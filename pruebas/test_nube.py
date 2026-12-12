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
DB={}; DENEGADOS=[]; PEDIDOS=[]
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
        # ---- primer acceso del administrador ----
        cp=await nuevo(b); await cp.goto(U+'/control.html?sala=nubesala1&nube'); await cp.wait_for_timeout(1500)
        ok('Con la nube: pide correo y contraseña antes de usar el panel', await cp.is_visible('#acceso'))
        await cp.evaluate("Nube.PARTE=4000")   # (documentos chicos: prueba que un tema largo se reparte en varios)
        await entrar(cp,'admin@pva.cl','mala')
        ok('Contraseña incorrecta: lo avisa y no entra', 'incorrectos' in (await cp.text_content('#accErr') or '') and await cp.is_visible('#acceso'))
        await entrar(cp,'admin@pva.cl','clave-admin')
        ok('Entra: se oculta el acceso y la cabecera muestra el usuario (admin)', not await cp.is_visible('#acceso') and 'admin@pva.cl · admin' in await cp.inner_text('#accUsuario'), await cp.inner_text('#accUsuario') if await cp.locator('#accUsuario').count() else '')
        st=f'usuarios/{ADMIN}/temas/'
        ok('Primera vez: sube todo a la nube (estado, tanda, logos) y la sala queda ligada al usuario',
           await esperar(lambda: tema(st+'state') and tema(st+'tanda') and tema(st+'perfil'), 15) and tema(st+'perfil')=={'room':'nubesala1'}, list(DB))
        ok('Catálogo compartido: lo guarda el administrador fuera de su carpeta', await esperar(lambda: tema('catalogo/logoseq') is not None and tema('catalogo/logostor') is not None))
        ok('Un tema largo se reparte en varios documentos', any('~' in k for k in DB), [k for k in DB if '~' in k][:3])
        await cp.fill('[data-f="team1.name"]','EQUIPO DE LA NUBE')
        ok('Un cambio llega a la nube en pocos segundos', await esperar(lambda: (tema(st+'state') or {}).get('state',{}).get('team1',{}).get('name')=='EQUIPO DE LA NUBE', 12))
        ok('La cabecera indica que está guardado en la nube', '☁ Guardado en la nube' in (await cp.get_attribute('#accUsuario','title') or ''), await cp.get_attribute('#accUsuario','title'))
        # ---- otro navegador, y el servidor MQTT perdió todo ----
        retained.clear()
        cp2=await nuevo(b, 1300); await cp2.goto(U+'/control.html?nube'); await cp2.wait_for_timeout(1500)
        ok('Otro navegador: también pide entrar', await cp2.is_visible('#acceso'))
        await entrar(cp2,'admin@pva.cl','clave-admin'); await cp2.wait_for_timeout(3500)
        ok('…abre la sala del usuario (los links de OBS no cambian)', 'sala=nubesala1' in cp2.url, cp2.url)
        await esperar(lambda: True, 1)
        ok('…y carga sus datos desde la nube aunque el servidor MQTT no tenga nada', await cp2.input_value('[data-f="team1.name"]')=='EQUIPO DE LA NUBE', await cp2.input_value('[data-f="team1.name"]'))
        ok('…y los vuelve a dejar en el servidor MQTT para OBS', any(k.endswith('/state') for k in retained) and any(k.endswith('/tanda') for k in retained), list(retained)[:4])
        # ---- usuario que no es administrador ----
        cp3=await nuevo(b); await cp3.goto(U+'/control.html?sala=nubesala3&nube'); await cp3.wait_for_timeout(1200)
        await entrar(cp3,'otro@pva.cl','clave-otro')
        ok('Otro usuario: entra sin "admin" y guarda en su propia carpeta', 'admin' not in await cp3.inner_text('#accUsuario') and await esperar(lambda: tema('usuarios/uidOTRO123/temas/state') is not None, 15))
        await cp3.wait_for_timeout(4000)
        ok('…no intenta escribir el catálogo compartido (nada rechazado)', not DENEGADOS, DENEGADOS)
        # ---- cerrar sesión ----
        await cp.click('#accSalir'); await cp.wait_for_timeout(500)
        ok('Salir: vuelve a pedir entrar y olvida la sesión en este navegador', await cp.is_visible('#acceso') and await cp.evaluate("localStorage.getItem('pva2_nube_sesion')") is None)
        await cp.reload(); await cp.wait_for_timeout(1200)
        ok('…también después de recargar', await cp.is_visible('#acceso'))
        await cp2.reload(); await cp2.wait_for_timeout(2500)
        ok('Sesión recordada: al recargar no pide entrar de nuevo', not await cp2.is_visible('#acceso') and await cp2.input_value('[data-f="team1.name"]')=='EQUIPO DE LA NUBE')
        ok('Sin errores de página', not ERRS, ERRS[:3])
        await b.close()
    print(f'\nRESUMEN nube: ok={sum(RES)} falla={len(RES)-sum(RES)}')
asyncio.run(main())
