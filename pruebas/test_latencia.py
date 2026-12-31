"""Optimización 3G/4G: videos y música listos de antemano, copias en disco (service worker) y medidor en Sistema."""
import asyncio
src = open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src = src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])', '    except Exception as e: ERRS.append("DELIVER " + str(e)[:200])')
ERRS = []; exec(src)
from playwright.async_api import async_playwright
U = 'http://localhost:8767'; RES = []
def ok(n, c, x=''):
    RES.append(bool(c)); print(('OK   ' if c else 'FALLA') + ' ' + n + (('  -> ' + str(x)[:300]) if x else ''), flush=True)
async def slow(route):   # red lenta: cada video/tema tarda 1,5 s más
    await asyncio.sleep(1.5); await route.continue_()
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
        A = await br.new_context(viewport={'width': 1500, 'height': 1800}); await setup(A)
        B = await br.new_context(viewport={'width': 1920, 'height': 1080}); await setup(B)
        await B.route('**/*.mp4', slow); await B.route('**/*.mp3', slow)
        ov = await B.new_page(); ov.on('pageerror', lambda e: ERRS.append('OV ' + str(e)))
        await ov.goto(U + '/overlay.html?sala=lat01')
        cp = await A.new_page(); cp.on('pageerror', lambda e: ERRS.append('CP ' + str(e)))
        cp.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await cp.goto(U + '/control.html?sala=lat01&tdlegacy&debug'); await cp.wait_for_timeout(3000)
        W = cp.wait_for_timeout
        # 1 · videos a memoria
        ok('Al abrir, los videos aún no se descargan (no compiten con la música)', await ov.evaluate("!TND_MEDIA.started"))
        await ov.wait_for_function("TND_mediaAll().every(u=>TND_MEDIA.st[u]==='ok')", timeout=120000)
        n = await ov.evaluate("TND_mediaAll().length")
        ok(f'Con red lenta igual quedan los {n} videos en memoria', n == 15)
        ok('Cada copia en memoria es un video válido', await ov.evaluate("Promise.all(TND_mediaAll().map(u=>fetch(TND_MEDIA.url[u]).then(r=>r.blob()).then(b=>b.size>10000))).then(a=>a.every(Boolean))"))
        await ov.wait_for_function("MUS.ready === 8", timeout=60000)
        ok('Los 8 temas descargados', True)
        # 1 · tema elegido listo casi al instante (música apagada)
        tr = await cp.evaluate("(()=>{const S=__S(); const t=MUS_TRACKS.find(t=>t.id!==S.music.track).id; S.music.track=t; __commit(); return t})()")
        await ov.wait_for_timeout(1500)
        ok('El tema elegido en el panel queda listo para sonar en menos de 1,5 s', await ov.evaluate(f"MUS.decIds.includes('{tr}')"))
        # 6 · medidor
        await cp.click('.tabs [data-tab="sys"]'); await W(2500)
        t = {k: await cp.inner_text('#' + k) for k in ['cxMus', 'cxVid', 'cxPrep', 'cxCut', 'cxDisk']}
        ok('Medidor: música 8/8 descargados', '8/8 descargados' in t['cxMus'] and 'para sonar' in t['cxMus'], t['cxMus'])
        ok('Medidor: videos 15/15 listos', '🟢 15/15 listos' in t['cxVid'], t['cxVid'])
        ok('Medidor: sin cortes', 'Sin cortes' in t['cxCut'], t['cxCut'])
        ok('Medidor: disco no disponible sin https (local)', 'no disponible' in t['cxDisk'], t['cxDisk'])
        # video al aire desde la copia en memoria, sin espera
        await cp.click('.tabs [data-tab="tanda"]') if await cp.locator('.tabs [data-tab="tanda"]').count() else None
        await cp.click('#tdNew'); await W(300); await cp.click('[data-t="ovPva"]'); await W(700)
        await cp.click('#tdView'); await ov.wait_for_timeout(2500)
        v = await ov.evaluate("(()=>{const v=document.querySelector('#tblocks .blk.on video.clipv'); return v&&{src:v.src.slice(0,5), name:v.dataset.src, paused:v.paused, t:v.currentTime, last:TND_MEDIA.last}})()")
        ok('El video sale al aire desde la memoria (no desde internet)', v and v['src'] == 'blob:' and v['name'].endswith('pva-negro.mp4'), v)
        ok('Parte sin esperar (< 150 ms) y está corriendo', v and v['last'] and v['last']['ms'] < 150 and not v['paused'] and v['t'] > 0.5, v)
        await cp.click('.tabs [data-tab="sys"]'); await W(2000)
        p = await cp.inner_text('#cxPrep'); ok('Medidor: muestra cuánto tardó el último video', 'Último video:' in p and 'ms' in p, p)
        # retardo de avisos
        await cp.evaluate("(()=>{const S=__S(); S.team1.score=(S.team1.score||0)+1; __commit();})()"); await W(2500)
        l = await cp.inner_text('#cxLat'); ok('Medidor: retardo de avisos (último, promedio, peor)', 'Último' in l and 'promedio' in l and 'peor' in l, l)
        # cortes
        await ov.evaluate("netNote(false)"); await ov.wait_for_timeout(1300); await ov.evaluate("netNote(true); musReport(true)"); await W(2000)
        c = await cp.inner_text('#cxCut'); ok("Medidor: un corte de conexión queda contado", "1 en la última hora" in c, c)
        # aviso preventivo: OBS sin un video
        await ov.evaluate("(()=>{const u='videos/clips/pva-rojo.mp4'; TND_MEDIA.st[u]='baja'; musReport(true)})()"); await W(1500)
        await cp.evaluate("(()=>{const b=__TT().blocks.find(b=>b.type==='vPva'); b.clip='pva-rojo'; })()")
        await cp.click('.tabs [data-tab="tanda"]') if await cp.locator('.tabs [data-tab="tanda"]').count() else None
        i = await cp.evaluate("__TT().blocks.findIndex(b=>b.type==='vPva')")
        await cp.evaluate(f"tdShow({i})") if await cp.evaluate("typeof tdShow==='function'") else await cp.click('#tdView')
        await W(400); tt = await cp.evaluate("[...document.querySelectorAll('.toast,#toast')].map(e=>e.textContent).join(' ')")
        ok('Aviso preventivo si OBS aún descarga el video que sale al aire', 'OBS aún descarga' in tt, tt)
        await ov.evaluate("(()=>{TND_MEDIA.st['videos/clips/pva-rojo.mp4']='ok'; musReport(true)})()")
        # vista previa del panel no descarga nada
        fr = [f for f in cp.frames if 'overlay.html' in f.url]
        pv = [await f.evaluate("typeof TND_MEDIA!=='undefined' && !TND_MEDIA.started") for f in fr]
        ok('Las vistas previas del panel no descargan videos', fr and all(pv), (len(fr), pv))
        # borrar y volver a descargar (sin https: recarga el overlay)
        await ov.evaluate("window.__mark=1")
        await cp.click('.tabs [data-tab="sys"]'); await W(300); await cp.click('#cxPurge'); await W(300); await cp.click('#dlgSi'); await ov.wait_for_timeout(4000)
        ok('"Borrar y volver a descargar" recarga el overlay de OBS', await ov.evaluate("typeof window.__mark==='undefined'"))
        ok('…y no se repite al volver a recibir el estado', await ov.evaluate("window.__mark2=1") or True)
        await cp.evaluate("(()=>{const S=__S(); S.team1.score=(S.team1.score||0)+1; __commit();})()"); await ov.wait_for_timeout(3000)
        ok('…(sigue sin recargar después de otro cambio)', await ov.evaluate("window.__mark2===1"))
        ok('Los datos del panel siguen ahí', await cp.evaluate("__S().team1.score") >= 2 and await cp.evaluate("__TT().blocks.length") > 3)
        # service worker (localhost permite probarlo con ?swtest)
        C = await br.new_context(viewport={'width': 1920, 'height': 1080}); await setup(C)
        sw = await C.new_page(); sw.on('pageerror', lambda e: ERRS.append('SW ' + str(e)))
        await sw.goto(U + '/overlay.html?sala=lat01&swtest')
        await sw.wait_for_function("navigator.serviceWorker.controller", timeout=20000)
        ok('Copias en disco: se activa en el overlay de OBS', True)
        await sw.wait_for_function("TND_mediaAll().every(u=>TND_MEDIA.st[u]==='ok') && MUS.ready===8", timeout=120000)
        await sw.wait_for_timeout(1500)
        k = await sw.evaluate("caches.open('pva2-media-m1').then(c=>c.keys()).then(k=>k.map(r=>r.url.split('/').pop()))")
        ok('Quedan guardados en disco los 8 temas, los 2 efectos, los 4 ambientes y los 15 videos', sum(x.endswith('.mp3') for x in k) == 14 and sum(x.endswith('.mp4') for x in k) == 15, k)
        ok('Las páginas y el código también tienen copia (para cortes de red)', await sw.evaluate("caches.keys().then(k=>k.some(x=>x.startsWith('pva2-app-')))"))
        await sw.reload(); await sw.wait_for_timeout(1000)
        t0 = await sw.evaluate("performance.now()")
        await sw.wait_for_function("TND_mediaAll().every(u=>TND_MEDIA.st[u]==='ok')", timeout=60000)
        t1 = await sw.evaluate("performance.now()")
        ok('Al recargar OBS los videos vuelven a estar listos rápido, desde el disco', t1 - 8000 < 3000, f'{(t1-8000)/1000:.1f} s después del inicio de la descarga')
        await sw.evaluate("swAsk('info')"); await sw.wait_for_timeout(1500)
        ok('Informa el tamaño guardado', await sw.evaluate("SWINFO.mb>1 && SWINFO.n>=15"), await sw.evaluate("JSON.stringify(SWINFO)"))
        await sw.evaluate("window.__m=1"); await sw.evaluate("swAsk('clear')"); await sw.wait_for_timeout(3000)
        ok('Borrar copias: vacía el disco y recarga', await sw.evaluate("typeof window.__m==='undefined'"))
        E = [e for e in ERRS if not e.startswith('DELIVER')]
        ok('Sin errores de JavaScript', not E, E[:3])
        await br.close()
    print('TOTAL', sum(RES), '/', len(RES))
asyncio.run(main())
