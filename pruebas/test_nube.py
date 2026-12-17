import asyncio
src=open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src=src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])','    except Exception as e: ERRS.append("DELIVER "+str(e)[:200])')
ERRS=[]; exec(src)
from playwright.async_api import async_playwright
import os, json as J, urllib.parse as UP
U=os.environ.get('TU','http://localhost:8766'); RES=[]
def ok(n,c,x=''):
    c=bool(c); RES.append(c); print(('OK   ' if c else 'FALLA')+' '+n+(('  -> '+str(x)[:200]) if x and not c else ''))

# ---- Firebase simulado (inicio de sesión + Firestore con las mismas reglas que el proyecto real) ----
ADMIN='vGNzNwbkZnYahwAnwt4jqUTEM3h1'; OBS='ADXcgCabUrgxuOv7pFYxUqBgBfp2'
USERS={'admin@pva.cl':('clave-admin',ADMIN),'obs@pvasport.cl':('clave-obs',OBS),'otro@pva.cl':('clave-otro','uidOTRO123')}
DB={}; DENEGADOS=[]; PEDIDOS=[]; DEMORA=[0]   # (DEMORA: segundos de espera de la consulta conjunta, para ver el aviso de carga)
PRE='projects/pva-marcador/databases/(default)/documents/'
def puede(uid, ruta, escribir):
    if not uid: return False
    if ruta.startswith('catalogo/'): return uid==ADMIN if escribir else True
    p=ruta.split('/')
    if p[0]=='usuarios' and len(p)>=2:
        if escribir: return uid==p[1] and uid!=OBS
        return uid==p[1] or uid==ADMIN or (uid==OBS and p[1]==ADMIN)
    return False
async def firebase(route):
    r=route.request; url=r.url; PEDIDOS.append(url)
    resp=lambda st,d: route.fulfill(status=st, content_type='application/json', body=J.dumps(d), headers={'Access-Control-Allow-Origin':'*'})
    if r.method=='OPTIONS': return await route.fulfill(status=204, headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'*'})
    if 'accounts:signInWithPassword' in url:
        d=J.loads(r.post_data); u=USERS.get(d.get('email'))
        if not u or u[0]!=d.get('password'): return await resp(400,{'error':{'message':'INVALID_LOGIN_CREDENTIALS'}})
        return await resp(200,{'localId':u[1],'email':d['email'],'idToken':'tk-'+u[1],'refreshToken':'rt-'+u[1],'expiresIn':'3600'})
    if 'securetoken' in url:
        rt=UP.parse_qs(r.post_data)['refresh_token'][0]
        if not rt.startswith('rt-'): return await resp(400,{'error':{'message':'INVALID_REFRESH_TOKEN'}})
        return await resp(200,{'id_token':'tk-'+rt[3:],'refresh_token':rt,'expires_in':'3600'})
    uid=(r.headers.get('authorization') or '').replace('Bearer tk-','') or None
    if url.endswith(':batchGet'):
        if DEMORA[0]: await asyncio.sleep(DEMORA[0])
        nombres=J.loads(r.post_data)['documents']; out=[]
        for nom in nombres:
            ruta=nom.split('/documents/',1)[1]
            if not puede(uid,ruta,False): DENEGADOS.append(ruta); return await resp(403,{'error':{'status':'PERMISSION_DENIED'}})
            out.append({'found':{'name':nom,'fields':DB[ruta]}} if ruta in DB else {'missing':nom})
        return await resp(200,out)
    if url.endswith(':commit'):
        ws=J.loads(r.post_data)['writes']
        for w in ws:
            ruta=w['update']['name'].split('/documents/',1)[1]
            if not puede(uid,ruta,True): DENEGADOS.append(ruta); return await resp(403,{'error':{'status':'PERMISSION_DENIED'}})
        for w in ws: DB[w['update']['name'].split('/documents/',1)[1]]=w['update']['fields']
        return await resp(200,{})
    ruta=UP.unquote(url.split('/documents/',1)[1])
    if not puede(uid,ruta,False): DENEGADOS.append(ruta); return await resp(403,{'error':{'status':'PERMISSION_DENIED'}})
    if ruta not in DB: return await resp(404,{'error':{'status':'NOT_FOUND'}})
    return await resp(200,{'name':PRE+ruta,'fields':DB[ruta]})
def tema(ruta):
    d=DB.get(ruta)
    if not d: return None
    n=int(d.get('n',{}).get('integerValue','1')); t=d['t']['stringValue']+''.join(DB.get(ruta+'~'+str(k),{'t':{'stringValue':''}})['t']['stringValue'] for k in range(1,n))
    return J.loads(t)

async def nuevo(b, w=1400):
    C=await b.new_context(viewport={'width':w,'height':2000}); await setup(C)
    for h in ('identitytoolkit','securetoken','firestore'): await C.route(f'https://{h}.googleapis.com/**', firebase)
    p=await C.new_page(); p.on('pageerror',lambda e:ERRS.append('CP '+str(e))); return p
async def entrar(p, email, clave):
    await p.fill('#accEmail',email); await p.fill('#accClave',clave); await p.click('#accEntrar'); await p.wait_for_timeout(800)
async def esperar(f, s=10):
    for _ in range(int(s*5)):
        if f(): return True
        await asyncio.sleep(.2)
    return False

async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        # ---- sin nube (pruebas locales): no pide entrar ----
        cp0=await nuevo(b); await cp0.goto(U+'/control.html?sala=nubelocal'); await cp0.wait_for_timeout(1500)
        ok('Sin la nube activa (local): el panel no pide entrar', await cp0.locator('#acceso').count()==0)
        await cp0.context.close()
        # ---- primer acceso del administrador (en el navegador que ya usaba la sala "nubesala1") ----
        cp=await nuevo(b); await cp.context.add_init_script("if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('pva2_room','nubesala1')}")
        await cp.goto(U+'/control.html?sala=otra999&nube'); await cp.wait_for_timeout(1500)
        ok('Con la nube: pide correo y contraseña y no se conecta a ninguna sala', await cp.is_visible('#acceso') and await cp.evaluate("!__mq_clients.length") and 'sala=' not in cp.url, cp.url)
        await entrar(cp,'admin@pva.cl','mala')
        ok('Contraseña incorrecta: lo avisa y no entra', 'incorrectos' in (await cp.text_content('#accErr') or '') and await cp.is_visible('#acceso'))
        await entrar(cp,'admin@pva.cl','clave-admin'); await cp.wait_for_timeout(2500)
        ok('Entra: se oculta el acceso y la cabecera muestra el usuario (admin)', not await cp.is_visible('#acceso') and 'admin@pva.cl · admin' in await cp.inner_text('#accUsuario'), await cp.inner_text('#accUsuario') if await cp.locator('#accUsuario').count() else '')
        st=f'usuarios/{ADMIN}/temas/'
        ok('Cuenta sin sala: toma la que ya usaba este navegador (el link de OBS no cambia), no la de la URL', await cp.inner_text('#roomCode')=='nubesala1' and tema(st+'perfil')=={'room':'nubesala1'}, [await cp.inner_text('#roomCode'), tema(st+'perfil')])
        ok('URL única del panel: sin código de sala (en la barra y en el link para compartir)', 'sala=' not in cp.url and (await cp.input_value('#lnkPanel')).endswith('/control.html'), [cp.url, await cp.input_value('#lnkPanel')])
        ok('Primera vez: sube todo a la nube (estado, tanda, logos)', await esperar(lambda: tema(st+'state') and tema(st+'tanda'), 15), list(DB))
        ok('Catálogo compartido: lo guarda el administrador fuera de su carpeta', await esperar(lambda: tema('catalogo/logoseq') is not None and tema('catalogo/logostor') is not None))
        await cp.evaluate("Nube.PARTE=1000")   # (documentos chicos: prueba que un tema largo se reparte en varios)
        await cp.fill('[data-f="team1.name"]','EQUIPO DE LA NUBE')
        ok('Un cambio llega a la nube en pocos segundos', await esperar(lambda: (tema(st+'state') or {}).get('state',{}).get('team1',{}).get('name')=='EQUIPO DE LA NUBE', 12))
        ok('Un tema largo se reparte en varios documentos', any('~' in k for k in DB), [k for k in DB if '~' in k][:3])
        ok('La cabecera indica que está guardado en la nube', '☁ Guardado en la nube' in (await cp.get_attribute('#accUsuario','title') or ''), await cp.get_attribute('#accUsuario','title'))
        ok('Con la nube no existe "Crear sala nueva (vacía)"', await cp.locator('#newRoom').count()==0 and 'Recrear sala' in await cp.inner_text('#moverSala'))
        # ---- administrador: la nube tiene equipos que su sala no tiene, y su sala (más nueva) tiene otros ----
        t=tema('catalogo/logoseq'); t['items'].append({'id':'eqsolonube','n':'EQUIPO SOLO EN NUBE','src':''}); DB['catalogo/logoseq']={'t':{'stringValue':J.dumps(t)},'n':{'integerValue':'1'}}
        k=next(k for k in retained if k.endswith('nubesala1/logoseq')); d=J.loads(retained[k])
        d['items']=[x for x in d['items'] if x['id']!='eqsolonube']+[{'id':'eqsolosala','n':'EQUIPO SOLO EN SALA','src':''}]; d['sentAt']+=10**9; d['mid']='sala:1'; retained[k]=J.dumps(d)
        await cp.evaluate("localStorage.removeItem('pva2_bk_nubesala1')"); await cp.reload(); await cp.wait_for_timeout(5000)
        nombres=await cp.evaluate("L.eq.map(x=>x.n)")
        ok('Administrador: junta el catálogo de la nube con el de su sala (no pierde nada)', 'EQUIPO SOLO EN NUBE' in nombres and 'EQUIPO SOLO EN SALA' in nombres, nombres)
        ok('…y lo deja igual en la nube y en su sala', await esperar(lambda: all(n in J.dumps(tema('catalogo/logoseq')) for n in ('SOLO EN NUBE','SOLO EN SALA')), 8) and all(n in retained[k] for n in ('SOLO EN NUBE','SOLO EN SALA')))
        vis="document.dispatchEvent(new Event('visibilitychange'))"
        await cp.evaluate(vis); await cp.wait_for_timeout(1500)   # (sala y nube ya iguales: queda la base de este navegador)
        t=tema('catalogo/logoseq'); t['items']=[x for x in t['items'] if x['id']!='eqsolosala']; t['sentAt']+=1; t['mid']='otro:1'; DB['catalogo/logoseq']={'t':{'stringValue':J.dumps(t)},'n':{'integerValue':'1'}}
        await cp.evaluate(vis); await cp.wait_for_timeout(1500)
        ok('Administrador: lo borrado en otro navegador (ya no está en la nube) se borra aquí y no vuelve', await cp.evaluate("!L.eq.some(x=>x.id==='eqsolosala')") and 'SOLO EN SALA' not in J.dumps(tema('catalogo/logoseq')))
        await cp.evaluate("L.eq=L.eq.filter(x=>x.id!=='eqsolonube')"); await cp.evaluate(vis); await cp.wait_for_timeout(1500)
        ok('…y lo borrado aquí no vuelve desde la nube (se borra también allá)', await cp.evaluate("!L.eq.some(x=>x.id==='eqsolonube')") and await esperar(lambda: 'SOLO EN NUBE' not in J.dumps(tema('catalogo/logoseq')), 8))
        ok('El resumen de la Biblioteca cuenta equipos y asociaciones', 'equipos ·' in (await cp.text_content('#sum-biblogos') or '') and 'asociaciones' in (await cp.text_content('#sum-biblogos') or ''), await cp.text_content('#sum-biblogos'))
        # ---- otro navegador, y el servidor MQTT perdió todo ----
        retained.clear()
        cp2=await nuevo(b, 1300); await cp2.goto(U+'/control.html?nube'); await cp2.wait_for_timeout(1500)
        ok('Otro navegador: también pide entrar', await cp2.is_visible('#acceso'))
        await entrar(cp2,'admin@pva.cl','clave-admin'); await cp2.wait_for_timeout(4000)
        ok('…abre la sala de la cuenta', await cp2.inner_text('#roomCode')=='nubesala1' and 'sala=' not in cp2.url, [await cp2.inner_text('#roomCode'), cp2.url])
        ok('…y carga sus datos desde la nube aunque el servidor MQTT no tenga nada', await cp2.input_value('[data-f="team1.name"]')=='EQUIPO DE LA NUBE', await cp2.input_value('[data-f="team1.name"]'))
        ok('…y los vuelve a dejar en el servidor MQTT para OBS', any(k.endswith('nubesala1/state') for k in retained) and any(k.endswith('nubesala1/tanda') for k in retained), list(retained)[:4])
        # ---- recrear la sala ----
        await cp2.click('#moverSala'); await cp2.click('#dlgSi'); await cp2.wait_for_timeout(4500)
        nueva=await cp2.inner_text('#roomCode')
        ok('Recrear sala: código nuevo y seguro, guardado en la cuenta, con los mismos datos', nueva!='nubesala1' and len(nueva)>=8 and await esperar(lambda: tema(st+'perfil')=={'room':nueva}, 8) and await cp2.input_value('[data-f="team1.name"]')=='EQUIPO DE LA NUBE', [nueva, tema(st+'perfil')])
        await cp.reload(); await cp.wait_for_timeout(4000)
        ok('…y el otro navegador de la cuenta pasa solo a la sala nueva', await cp.inner_text('#roomCode')==nueva, await cp.inner_text('#roomCode'))
        # ---- usuario que no es administrador (primer ingreso) ----
        t=tema('catalogo/logoseq'); t['items'].append({'id':'eqcat1','n':'EQUIPO DEL CATALOGO','src':''}); t['sentAt']+=1; t['mid']='prueba:1'
        DB['catalogo/logoseq']={'t':{'stringValue':J.dumps(t)},'n':{'integerValue':'1'}}
        cp3=await nuevo(b); await cp3.goto(U+'/control.html?nube'); await cp3.wait_for_timeout(1200)
        await entrar(cp3,'otro@pva.cl','clave-otro'); await cp3.wait_for_timeout(4000)
        ok('Otro usuario: entra sin "admin", con su propia sala nueva, y guarda en su carpeta', 'admin' not in await cp3.inner_text('#accUsuario') and await cp3.inner_text('#roomCode') not in ('nubesala1', nueva) and await esperar(lambda: tema('usuarios/uidOTRO123/temas/state') is not None, 15))
        ok('…ya en su primer ingreso ve el catálogo compartido del administrador', await cp3.evaluate("L.eq.some(x=>x.n==='EQUIPO DEL CATALOGO')") and 'EQUIPO DEL CATALOGO' in await cp3.evaluate("[...document.querySelectorAll('#bibLogos input')].map(e=>e.value).join()+document.getElementById('bibLogos').textContent"))
        ok('…y no lo puede modificar (solo lectura)', await cp3.is_visible('[data-catlectura]') and await cp3.evaluate("document.querySelector('fieldset.sinmarco').disabled"))
        await cp3.wait_for_timeout(4000)
        ok('…no intenta escribir el catálogo compartido (nada rechazado)', not DENEGADOS, DENEGADOS)
        # navegador con asociaciones viejas + servidor MQTT con una versión más nueva del catálogo: manda el del administrador
        sala3=await cp3.inner_text('#roomCode'); k=next(k for k in retained if k.endswith(sala3+'/logoseq'))
        d=J.loads(retained[k]); d['items']=[{'id':'eqfantasma','n':'EQUIPO FANTASMA','src':''}]; d['sentAt']+=10**9; d['mid']='fantasma:1'; retained[k]=J.dumps(d)
        await cp3.evaluate("localStorage.setItem('pva2_logos_equipos2', JSON.stringify([{id:'eqviejo',n:'EQUIPO VIEJO',src:''}]))")
        await cp3.reload(); await cp3.wait_for_timeout(5000)
        nombres=await cp3.evaluate("L.eq.map(x=>x.n)")
        ok('Usuario: su catálogo queda igual al del administrador (sin lo del navegador ni lo del servidor)', 'EQUIPO DEL CATALOGO' in nombres and 'EQUIPO FANTASMA' not in nombres and 'EQUIPO VIEJO' not in nombres, nombres)
        ok('…y su sala (OBS) recibe el catálogo del administrador', 'EQUIPO DEL CATALOGO' in retained[k] and 'FANTASMA' not in retained[k])
        t=tema('catalogo/logoseq'); t['items'].append({'id':'eqcat2','n':'EQUIPO NUEVO DEL ADMIN','src':''}); t['sentAt']+=1; t['mid']='prueba:2'
        DB['catalogo/logoseq']={'t':{'stringValue':J.dumps(t)},'n':{'integerValue':'1'}}
        await cp3.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await cp3.wait_for_timeout(1500)
        ok('…y ve los cambios del administrador al volver al panel', await cp3.evaluate("L.eq.some(x=>x.n==='EQUIPO NUEVO DEL ADMIN')"))
        # ---- cerrar sesión ----
        await cp.click('#accSalir'); await cp.wait_for_timeout(1500)
        ok('Salir: vuelve a pedir entrar, olvida la sesión y se desconecta', await cp.is_visible('#acceso') and await cp.evaluate("localStorage.getItem('pva2_nube_sesion')") is None and await cp.evaluate("!__mq_clients.length"))
        await cp2.reload(); await cp2.wait_for_timeout(2500)
        ok('Sesión recordada: al recargar no pide entrar de nuevo', not await cp2.is_visible('#acceso') and await cp2.input_value('[data-f="team1.name"]')=='EQUIPO DE LA NUBE')
        # ---- carga: aviso que bloquea, una sola consulta, llave recordada ----
        DEMORA[0]=2; n0=len(PEDIDOS); await cp2.reload(); await cp2.wait_for_timeout(1200)
        ok('Mientras llegan los datos de la nube: aviso "Cargando tus datos…" que tapa el panel', await cp2.is_visible('#accCargando'))
        DEMORA[0]=0
        for _ in range(40):   # (hasta ~8 s: la demora simulada vale para cada consulta)
            if not await cp2.is_visible('#accCargando'): break
            await cp2.wait_for_timeout(200)
        ok('…y se quita al llegar', not await cp2.is_visible('#accCargando') and await cp2.input_value('[data-f="team1.name"]')=='EQUIPO DE LA NUBE')
        pedidos=PEDIDOS[n0:]
        ok('Al recargar: no pide una llave nueva y lee todo en una sola consulta (más una por las partes largas)', not any('securetoken' in u for u in pedidos) and sum(u.endswith(':batchGet') for u in pedidos)<=2 and not any('/documents/' in u and not u.endswith((':batchGet',':commit')) for u in pedidos), pedidos)
        # ---- varias cuentas en el mismo navegador ----
        await cp2.click('#accSalir'); await cp2.wait_for_timeout(1500)
        ok('Salir borra también la llave recordada', await cp2.evaluate("sessionStorage.getItem('pva2_nube_tk')") is None)
        await entrar(cp2,'otro@pva.cl','clave-otro'); await cp2.wait_for_timeout(5000)
        ok('Mismo navegador, otra cuenta: abre su sala y sus datos (nada del administrador)', await cp2.inner_text('#roomCode') not in (nueva,'nubesala1') and await cp2.input_value('[data-f="team1.name"]')!='EQUIPO DE LA NUBE')
        await cp2.fill('[data-f="team1.name"]','EQUIPO DEL OTRO'); await cp2.wait_for_timeout(5000)
        await cp2.click('#accSalir'); await cp2.wait_for_timeout(1500)
        await entrar(cp2,'admin@pva.cl','clave-admin'); await cp2.wait_for_timeout(5000)
        ok('…y al volver el administrador, todo lo suyo intacto (aquí y en la nube)', await cp2.inner_text('#roomCode')==nueva and await cp2.input_value('[data-f="team1.name"]')=='EQUIPO DE LA NUBE'
           and (tema(st+'state') or {}).get('state',{}).get('team1',{}).get('name')=='EQUIPO DE LA NUBE' and (tema('usuarios/uidOTRO123/temas/state') or {}).get('state',{}).get('team1',{}).get('name')=='EQUIPO DEL OTRO')
        ok('Sin errores de página', not ERRS, ERRS[:3])
        await b.close()
    print(f'\nRESUMEN nube: ok={sum(RES)} falla={len(RES)-sum(RES)}')
asyncio.run(main())
