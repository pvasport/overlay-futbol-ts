import asyncio
src=open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src=src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])','    except Exception as e: ERRS.append("DELIVER "+str(e)[:200])')
ERRS=[]; exec(src)
from playwright.async_api import async_playwright
U='http://localhost:8766'; RES=[]
def ok(n,c,x=''):
    RES.append(c); print(('OK   ' if c else 'FALLA')+' '+n+(('  -> '+str(x)) if x else ''))
ST='window.P3D ? P3D.state() : null'
import time
async def hasta(pg, cond, ms=20000):
    # espera a que el jugador 3D llegue al estado (en un equipo lento, como el de GitHub, las animaciones tardan más)
    t0 = time.time()
    while (time.time() - t0) * 1000 < ms:
        s = await pg.evaluate(ST)
        if s and cond(s): return s
        await pg.wait_for_timeout(250)
    return await pg.evaluate(ST)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        A=await b.new_context(viewport={'width':1500,'height':2600}); await setup(A)
        B=await b.new_context(viewport={'width':1920,'height':1080}); await setup(B)
        ov=await B.new_page(); ov.on('pageerror',lambda e:ERRS.append('OV '+str(e))); await ov.goto(U+'/overlay.html?sala=lab9')
        cp=await A.new_page(); cp.on('pageerror',lambda e:ERRS.append('CP '+str(e))); await cp.goto(U+'/control.html?sala=lab9'); await cp.wait_for_timeout(2500)
        ok('Panel: "Mostrar" jugador 3D activo por defecto', await cp.get_attribute('#hpOn','class')=='on')
        ok('Al abrir no carga el 3D de inmediato', await ov.evaluate('!window.P3D'))
        await ov.wait_for_timeout(9000)
        s0=await ov.evaluate(ST)
        ok('Precarga en segundo plano, sin mostrarse', s0 and s0['shown']==0 and s0['display']=='none' and await ov.evaluate('window.P3D_STATUS')=='listo', s0)
        ok('Panel indica "Jugador 3D listo"', 'listo' in await cp.inner_text('#hpStat'), await cp.inner_text('#hpStat'))
        await cp.click('[data-hgpos="left"]'); await cp.click('#tHg1', click_count=2); s=await hasta(ov, lambda s: s['shown']==1 and s['prog']==1, 30000)
        ok('Holograma Quillota → jugador 3D aparece', s and s['shown']==1 and s['prog']==1 and s['display']=='block', s)
        ok('Camiseta de Quillota (azul)', s and s['shirt']=='2f62d0'[0:0]+'#2f62d0', s and s['shirt'])
        ok('Holograma a la izquierda → jugador a la derecha', s and s['left']=='1110px')
        ok('Escudo del equipo en el pecho', s and s['crest'])
        ok('Resumen del panel indica el jugador', 'con jugador 3D' in await cp.inner_text('#sum-holograma'))
        await ov.screenshot(path='/tmp/ov/p3d_qui.png')
        await ov.wait_for_timeout(2500); s=await ov.evaluate(ST)
        ok('Primera jugada después de unos segundos: recibe un pase', s['anim'] in ('idle','receive') and s['ball'] in ('off','pase','pie'), s)
        s=await hasta(ov, lambda s: s['ball']=='pie', 25000)
        ok('Pelota: llega con el pase y queda en sus pies', s['ball']=='pie', s)
        ok('Dominadas: la pelota va al pie y sube con él', await ov.evaluate("P3D.jugar('kick')") and (await hasta(ov, lambda s: s['anim']=='kick' and s['ball']=='kick'))['ball']=='kick')
        ok('Celebración', await ov.evaluate("P3D.jugar('victory')") and (await hasta(ov, lambda s: s['anim']=='victory'))['anim']=='victory')
        await cp.click('[data-hgpos="right"]')
        ok('Holograma a la derecha → jugador a la izquierda', (await hasta(ov, lambda s: s['left']=='250px'))['left']=='250px')
        await cp.click('#tHg2', click_count=2); s=await hasta(ov, lambda s: s['shown']==2 and s['prog']==1, 30000)
        ok('Cambiar a Los Placeres: sale y entra con su camiseta', s['shown']==2 and s['shirt']=='#ffd21f' and s['prog']==1, s)
        await ov.screenshot(path='/tmp/ov/p3d_aflp.png')
        await cp.click('#hpOff'); s=await hasta(ov, lambda s: s['shown']==0 and s['display']=='none')
        ok('"No mostrar" oculta solo al jugador', s['shown']==0 and s['display']=='none' and 'hidden' not in (await ov.get_attribute('#hg','class')))
        await cp.click('#hpOn')
        ok('"Mostrar" lo vuelve a traer', (await hasta(ov, lambda s: s['shown']==2))['shown']==2)
        await cp.click('#tHg2', click_count=2); s=await hasta(ov, lambda s: s['shown']==0 and s['display']=='none')
        ok('Ocultar holograma oculta al jugador (sin gastar GPU)', s['shown']==0 and s['display']=='none', s)
        # intercambio de equipos con holograma visible
        await cp.click('[data-hgpos="left"]'); await cp.click('#tHg1', click_count=2); await ov.wait_for_timeout(8000)
        await cp.click('#swap'); await ov.wait_for_timeout(8000)
        s=await ov.evaluate(ST)
        ok('Intercambiar equipos: el jugador toma la camiseta del nuevo equipo', s['shown']==1 and s['shirt']=='#ffd21f', s)
        await cp.click('#swap'); await ov.wait_for_timeout(6000); await cp.click('#tHg1', click_count=2); await ov.wait_for_timeout(2500)
        # modo verde
        V=await b.new_context(viewport={'width':1920,'height':1080}); await setup(V)
        vg=await V.new_page(); vg.on('pageerror',lambda e:ERRS.append('VG '+str(e))); await vg.goto(U+'/overlay.html?sala=lab9&fondo=verde'); await vg.wait_for_timeout(2000)
        await cp.click('#tHg1', click_count=2)
        ok('Modo verde: jugador visible', (await hasta(vg, lambda s: s.get('shown')==1, 30000) or {}).get('shown')==1)
        await vg.screenshot(path='/tmp/ov/p3d_verde.png')
        await cp.click('#tHg1', click_count=2); await vg.wait_for_timeout(2500)
        # PC sin aceleración gráfica: aviso claro en el panel y el holograma sigue funcionando
        b2=await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--disable-gpu','--disable-software-rasterizer'])
        A2=await b2.new_context(viewport={'width':1500,'height':2600}); await setup(A2)
        c2=await A2.new_page(); c2.on('pageerror',lambda e:ERRS.append('C2 '+str(e))); await c2.goto(U+'/control.html?sala=lab10'); await c2.wait_for_timeout(2500)
        await c2.click('#tHg1', click_count=2); await c2.wait_for_timeout(6000)
        t2=await c2.inner_text('#hpStat')
        ok('Sin WebGL: el panel muestra el aviso con la solución', 'sin WebGL' in t2 and 'OBS' in t2, t2)
        fr=c2.frame_locator('#pvf')
        ok('Sin WebGL: el holograma igual se muestra', 'hidden' not in (await fr.locator('#hg').get_attribute('class')))
        await c2.click('#tHg1', click_count=2); await c2.wait_for_timeout(1500); await b2.close()
        ERRS[:]=[e for e in ERRS if 'detached' not in e]
        ok('Sin errores de JavaScript', not ERRS, ERRS[:3])
        await b.close()
    print(f'\n{sum(RES)}/{len(RES)} pruebas OK')
asyncio.run(main())
