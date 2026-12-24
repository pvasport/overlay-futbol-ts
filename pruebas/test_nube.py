import asyncio, json
src=open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src=src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])','    except Exception as e: ERRS.append("DELIVER "+str(e)[:200])')
ERRS=[]; exec(src)
from playwright.async_api import async_playwright
import time, os, json as J, urllib.parse as UP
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
        if len(p)>=3 and p[2]=='privado': return uid==p[1]   # regla recomendada: los ajustes de la cuenta solo los lee su dueño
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
async def esperar_async(f, seg):
    for _ in range(int(seg*4)):
        try:
            if await f(): return True
        except Exception: pass
        await asyncio.sleep(.25)
    return False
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
        await cp.evaluate("L.eq=[{id:'eqmio1',n:'EQUIPO MIO',src:''}]; commitLogosEq(false)")
        ok('Mis equipos se guardan en la carpeta de la cuenta (no hay catálogo compartido)', await esperar(lambda: 'EQUIPO MIO' in J.dumps(tema(st+'logoseq') or {}), 10) and tema('catalogo/logoseq') is None)
        await cp.evaluate("Nube.PARTE=1000")   # (documentos chicos: prueba que un tema largo se reparte en varios)
        await cp.fill('[data-f="team1.name"]','EQUIPO DE LA NUBE')
        ok('Un cambio llega a la nube en pocos segundos', await esperar(lambda: (tema(st+'state') or {}).get('state',{}).get('team1',{}).get('name')=='EQUIPO DE LA NUBE', 12))
        ok('Un tema largo se reparte en varios documentos', any('~' in k for k in DB), [k for k in DB if '~' in k][:3])
        ok('La cabecera indica que está guardado en la nube', '☁ Guardado en la nube' in (await cp.get_attribute('#accUsuario','title') or ''), await cp.get_attribute('#accUsuario','title'))
        ok('Con la nube no existe "Crear sala nueva (vacía)"', await cp.locator('#newRoom').count()==0 and 'Recrear sala' in await cp.inner_text('#moverSala'))
        # ---- un servidor vacío (o con una lista vacía más nueva) no borra Mis equipos ----
        k=next(k for k in retained if k.endswith('nubesala1/logoseq')); d=J.loads(retained[k])
        d['items']=[]; d['sentAt']+=10**9; d['m']=d.get('m',0)+10**9 if 'm' in d else None; d.pop('m') if d.get('m') is None else None; d['mid']='vacio:1'; retained[k]=J.dumps(d)
        await cp.reload(); await cp.wait_for_timeout(5000)
        ok('Una lista vacía del servidor no borra Mis equipos (y se vuelven a enviar)', await cp.evaluate("L.eq.some(x=>x.n==='EQUIPO MIO')") and await esperar(lambda: 'EQUIPO MIO' in retained[k], 8))
        ok('El resumen de Recursos cuenta Mis equipos', '1 equipo' in (await cp.text_content('#sum-biblogos') or ''), await cp.text_content('#sum-biblogos'))
        # ---- otro navegador, y el servidor MQTT perdió todo ----
        retained.clear()
        cp2=await nuevo(b, 1300); await cp2.goto(U+'/control.html?nube'); await cp2.wait_for_timeout(1500)
        ok('Otro navegador: también pide entrar', await cp2.is_visible('#acceso'))
        await entrar(cp2,'admin@pva.cl','clave-admin'); await cp2.wait_for_timeout(4000)
        ok('…abre la sala de la cuenta', await cp2.inner_text('#roomCode')=='nubesala1' and 'sala=' not in cp2.url, [await cp2.inner_text('#roomCode'), cp2.url])
        ok('…y carga sus datos desde la nube aunque el servidor MQTT no tenga nada', await cp2.input_value('[data-f="team1.name"]')=='EQUIPO DE LA NUBE', await cp2.input_value('[data-f="team1.name"]'))
        await cp2.fill('[data-f="team1.name"]','EQUIPO DE LA NUBE 2'); await cp.wait_for_timeout(2500)
        ok('Otro equipo con la misma cuenta cambia la sala: sin aviso de "otro dispositivo"', await cp.locator('#avisoIntruso').count()==0 and await cp.input_value('[data-f="team1.name"]')=='EQUIPO DE LA NUBE 2', await cp.input_value('[data-f="team1.name"]'))
        await cp2.fill('[data-f="team1.name"]','EQUIPO DE LA NUBE'); await cp.wait_for_timeout(1500)
        ok('…y los vuelve a dejar en el servidor MQTT para OBS', any(k.endswith('nubesala1/state') for k in retained) and any(k.endswith('nubesala1/tanda') for k in retained), list(retained)[:4])
        # ---- ajustes de la cuenta: servidores, claves del privado y llave de GitHub en todos los equipos ----
        await cp.evaluate("ajustesGuardar({red:'ambos', panel:{u:'panelu',p:'clave1'}, obs:{u:'obsu',p:'clave2'}, ghRepo:'pvasport/videos', ghToken:'tok123'})")
        aj=lambda: J.loads((DB.get('usuarios/'+ADMIN+'/privado/ajustes') or {}).get('t',{}).get('stringValue','null') or 'null')
        ok('Los ajustes se guardan en la cuenta, en su carpeta privada', await esperar(lambda: (aj() or {}).get('red')=='ambos', 6) and aj()['panel']=={'u':'panelu','p':'clave1'} and aj()['ghToken']=='tok123')
        ok('El otro equipo de la cuenta recibe el aviso, se pone igual y se reconecta solo (Privado + Públicos)', await esperar_async(lambda: cp2.evaluate("Almacen.leerTexto('red')==='ambos' && BROKERS.length===4"), 15), await cp2.evaluate("[Almacen.leerTexto('red'), BROKERS.length]"))
        ok('…con el usuario y la clave del privado y la llave de GitHub', await cp2.evaluate("JSON.stringify([Almacen.credencial('priv_panel'), Almacen.credencial('priv_obs'), Almacen.leerTexto('gh_repo'), Almacen.leerTexto('gh_token')])") == J.dumps([{'u':'panelu','p':'clave1'},{'u':'obsu','p':'clave2'},'pvasport/videos','tok123'], separators=(',',':')))
        await cp.evaluate("ajustesGuardar({red:'publico', panel:null, obs:null})"); await cp.wait_for_timeout(500)
        ok('Volver a "Públicos" en un equipo: el otro también vuelve', await esperar_async(lambda: cp2.evaluate("Almacen.leerTexto('red')==='publico' && BROKERS.length===3 && !Almacen.credencial('priv_panel')"), 15))
        await cp2.wait_for_timeout(1500)
        # ---- desde la pantalla real (Aplicar recarga el panel): el aviso tiene que salir antes de la recarga ----
        await cp.evaluate('''() => { const v = (id, x) => { const e = document.getElementById(id); e.value = x; e.dispatchEvent(new Event('input', {bubbles: true})); };
          document.getElementById('redPriv').click(); setTimeout(() => { v('privUsu', 'panelu2'); v('privClave', 'clave3'); v('obsUsu', 'obsu2'); v('obsClave', 'clave4');
          setTimeout(() => { document.getElementById('redAplicar').click(); setTimeout(() => document.getElementById('dlgSi').click(), 300); }, 200); }, 200); }''')
        t0=time.time()
        ok('Aplicar servidores en la pantalla: el otro equipo se reconecta solo en segundos (sin esperar la revisión de cada minuto)', await esperar_async(lambda: cp2.evaluate("Almacen.leerTexto('red')==='ambos' && BROKERS.length===4 && (Almacen.credencial('priv_panel')||{}).u==='panelu2'"), 12), await cp2.evaluate("[Almacen.leerTexto('red'), BROKERS.length]"))
        ok('…y el que hizo el cambio queda igual tras recargar', await esperar_async(lambda: cp.evaluate("Almacen.leerTexto('red')==='ambos' && BROKERS.length===4"), 10))
        # el reloj del teléfono adelantado una hora no debe impedir que reciba el cambio
        await cp2.evaluate("Almacen.guardar('ajustes_at', String(Date.now()+3600000))")
        await cp.wait_for_timeout(1500); await cp.evaluate("ajustesGuardar({red:'publico', panel:null, obs:null})")
        ok('Con el reloj de otro equipo adelantado, igual recibe el cambio (no se compara con su reloj)', await esperar_async(lambda: cp2.evaluate("Almacen.leerTexto('red')==='publico' && BROKERS.length===3"), 15), await cp2.evaluate("[Almacen.leerTexto('red'), BROKERS.length]"))
        await cp2.wait_for_timeout(1500); await cp.wait_for_timeout(1500)
        ok('…y no devuelve sus ajustes viejos a la nube', (aj() or {}).get('red')=='publico', aj())
        # ---- tanda: guardado en la nube visible, y botón Guardar que lo comprueba ----
        await cp.click('.tabs [data-tab="tanda"]'); await cp.wait_for_timeout(400); await cp.click('#tdk [data-tds="ed"]'); await cp.wait_for_timeout(300)
        campo=cp.locator('#tdFields input[type=text]').first; await campo.fill('TANDA EN LA NUBE')
        ok('Tanda: el editor muestra "Guardado en la nube" con la hora', await esperar_async(lambda: cp.evaluate("/Guardado en la nube · \\d/.test(document.getElementById('tdGuardado').textContent)"), 12), await cp.inner_text('#tdGuardado'))
        ok('…y la tanda está en la nube', 'TANDA EN LA NUBE' in json.dumps(tema(st+'tanda') or {}))
        await cp.click('#tdGuardar')
        ok('Botón Guardar: la guarda y la comprueba leyéndola de la nube', await esperar_async(lambda: cp.evaluate("document.getElementById('tdGuardado').textContent.includes('comprobada en la nube')"), 10), await cp.inner_text('#tdGuardado'))
        await cp.click('.tabs [data-tab="pre"]'); await cp.wait_for_timeout(300)
        # ---- recrear la sala ----
        await cp2.click('#moverSala'); await cp2.click('#dlgSi'); await cp2.wait_for_timeout(4500)
        nueva=await cp2.inner_text('#roomCode')
        ok('Recrear sala: código nuevo y seguro, guardado en la cuenta, con los mismos datos', nueva!='nubesala1' and len(nueva)>=8 and await esperar(lambda: tema(st+'perfil')=={'room':nueva}, 8) and await cp2.input_value('[data-f="team1.name"]')=='EQUIPO DE LA NUBE', [nueva, tema(st+'perfil')])
        await cp.reload(); await cp.wait_for_timeout(4000)
        ok('…y el otro navegador de la cuenta pasa solo a la sala nueva', await cp.inner_text('#roomCode')==nueva, await cp.inner_text('#roomCode'))
        # ---- usuario que no es administrador (primer ingreso) ----
        cp3=await nuevo(b); await cp3.goto(U+'/control.html?nube'); await cp3.wait_for_timeout(1200)
        await entrar(cp3,'otro@pva.cl','clave-otro'); await cp3.wait_for_timeout(4000)
        ok('Otro usuario: entra sin "admin", con su propia sala nueva, y guarda en su carpeta', 'admin' not in await cp3.inner_text('#accUsuario') and await cp3.inner_text('#roomCode') not in ('nubesala1', nueva) and await esperar(lambda: tema('usuarios/uidOTRO123/temas/state') is not None, 15))
        ok('…con sus propios equipos: no ve los del administrador', not await cp3.evaluate("L.eq.some(x=>x.n==='EQUIPO MIO')"))
        await cp3.wait_for_timeout(4000)
        ok('…no intenta escribir el catálogo compartido (nada rechazado)', not DENEGADOS, DENEGADOS)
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
        ok('Al recargar: no pide una llave nueva y lee todo en una sola consulta (más una por las partes largas y otra por los ajustes de la cuenta)', not any('securetoken' in u for u in pedidos) and sum(u.endswith(':batchGet') for u in pedidos)<=3 and not any('/documents/' in u and not u.endswith((':batchGet',':commit')) for u in pedidos), pedidos)
        # ---- equipo nuevo (sin nada guardado) con el servidor MQTT vacío (ej. el privado recién activado) y la nube lenta ----
        sala_n=await cp2.inner_text('#roomCode'); vacio={k:v for k,v in retained.items() if ('/'+sala_n+'/') in k}
        for k in vacio: retained.pop(k)
        cp4=await nuevo(b); await cp4.goto(U+'/control.html?nube'); await cp4.wait_for_timeout(1200)
        DEMORA[0]=3; await entrar(cp4,'admin@pva.cl','clave-admin')
        for _ in range(25):   # (la nube simulada atiende de a una consulta, con 3 s cada una)
            await cp4.wait_for_timeout(1000)
            try:
                if await cp4.evaluate("cargaLista && ready"): break
            except Exception: pass   # (recargando a la sala de la cuenta)
        DEMORA[0]=0; await cp4.wait_for_timeout(2500)
        ok('Equipo nuevo con el servidor vacío y la nube lenta: trae los datos de la nube (no los valores iniciales)', await cp4.input_value('[data-f="team1.name"]')=='EQUIPO DE LA NUBE', await cp4.input_value('[data-f="team1.name"]'))
        ok('…y no pisa lo guardado en la nube ni en el servidor', (tema(st+'state') or {}).get('state',{}).get('team1',{}).get('name')=='EQUIPO DE LA NUBE' and any(k.endswith(sala_n+'/state') and 'EQUIPO DE LA NUBE' in v for k,v in retained.items()), (tema(st+'state') or {}).get('state',{}).get('team1'))
        await cp4.context.close()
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
