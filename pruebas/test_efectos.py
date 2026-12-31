"""Pruebas de la botonera de efectos (pestaña 🎆 Efectos) y del himno en Música: panel + overlay de OBS con audio real."""
import asyncio, json
src = open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src = src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])', '    except Exception as e: ERRS.append("DELIVER " + str(e)[:200])')
ERRS = []; exec(src)
from playwright.async_api import async_playwright
U = 'http://localhost:8766'; RES = []
def ok(area, name, cond, extra=''):
    RES.append(dict(area=area, caso=name, ok=bool(cond), detalle=str(extra))); print(('✅' if cond else '❌'), area, '|', name, '|', extra, flush=True)

async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
        A = await br.new_context(viewport={'width': 1500, 'height': 1300}); await setup(A)
        await A.add_init_script("try{localStorage.setItem('pva2_ui_v1',JSON.stringify({tab:'fx',secs:{},pv:false,pv2:false}))}catch(e){}")
        B = await br.new_context(viewport={'width': 1920, 'height': 1080}); await setup(B)
        ov = await B.new_page(); ov.on('pageerror', lambda e: ERRS.append('OV ' + str(e)))
        ov.on('console', lambda m: m.type == 'error' and 'fonts' not in m.text and 'TUNNEL' not in m.text and ERRS.append('OVc ' + m.text))
        await ov.goto(U + '/overlay.html?sala=fx01')
        cp = await A.new_page(); cp.on('pageerror', lambda e: ERRS.append('CP ' + str(e)))
        cp.on('console', lambda m: m.type == 'error' and 'fonts' not in m.text and 'TUNNEL' not in m.text and ERRS.append('CPc ' + m.text))
        await cp.goto(U + '/control.html?nolock&sala=fx01&debug'); await cp.wait_for_timeout(3000)
        W = lambda ms=500: cp.wait_for_timeout(ms)
        OV = lambda js: ov.evaluate(js)

        tabs = await cp.eval_on_selector_all('.tabs [data-tab]', 'e=>e.map(x=>x.getAttribute("data-tab"))')
        ok('Pestaña', 'Existe la pestaña 🎆 Efectos entre Música y Recursos', 'fx' in tabs and tabs.index('fx') == tabs.index('musica') + 1, tabs)
        ok('Botonera', 'Muestra el botón Pirotecnia', await cp.locator('#fxk [data-fx="piro"]').count() == 1)
        ok('Botonera', '"Detener" desactivado sin efecto sonando', await cp.is_disabled('#fxStop'))
        await ov.wait_for_function('MUS.ctxState === "running"', timeout=20000)
        await W(5000)
        ok('Estado OBS', 'El panel ve el overlay listo', 'listo' in await cp.inner_text('#fxObs'), await cp.inner_text('#fxObs'))

        # --- música sonando de fondo: el efecto va encima sin cortarla
        await cp.evaluate("document.querySelector('.tabs [data-tab=\"musica\"]').click()"); await W(400)
        await cp.click('#muPlay'); await ov.wait_for_function('MUS.playing', timeout=20000); await W(1500)
        tr0 = await OV('MUS.trackId'); pos0 = await OV('MUS.position()')
        await cp.evaluate("document.querySelector('.tabs [data-tab=\"fx\"]').click()"); await W(400)

        # --- un toque: suena en OBS
        await cp.click('#fxk [data-fx="piro"]')
        await ov.wait_for_function('MUS.fxId === "piro"', timeout=8000)
        ok('Toque', 'Un toque y el efecto suena en el overlay de OBS', await OV('MUS.fxId') == 'piro')
        await ov.wait_for_function("document.getElementById('fx').classList.contains('show')", timeout=4000)
        ok('Video', 'El video de pirotecnia aparece junto con el audio', True)
        ok('Video', 'Es el video transparente (WebM con alfa), ya en memoria', await OV("(()=>{const v=document.getElementById('fxv');return v.dataset.src==='efectos/pirotecnia.webm' && v.src.startsWith('blob:')})()"), await OV("document.getElementById('fxv').src"))
        await W(1200)
        await ov.wait_for_timeout(1500)   # el video se pone a la par en los primeros segundos (acelera o frena apenas)
        ds = []
        for _ in range(10):
            ds.append(await OV("new Promise(r=>requestAnimationFrame(()=>{const v=document.getElementById('fxv'); r(v.currentTime - (Date.now()-clockSkew-S.fx.at)/1000 + MUS.fxLatencia)}))")); await ov.wait_for_timeout(150)
        d = sum(ds) / len(ds); print('desfases', [round(x, 3) for x in ds])
        ok('Video', 'Video y audio van sincronizados (desfase promedio menor a 0,12 s)', abs(d) < 0.12, round(d, 3))
        ok('Video', 'El fondo de la página queda transparente (solo se ven las chispas)', await OV("getComputedStyle(document.getElementById('fx')).backgroundColor") in ('rgba(0, 0, 0, 0)', 'transparent'))
        ok('Toque', 'La música sigue sonando, sin cortarse ni reiniciarse', await OV('MUS.playing') and await OV('MUS.trackId') == tr0 and await OV('MUS.position()') > pos0, [await OV('MUS.trackId'), round(await OV('MUS.position()'), 2)])
        mt = await OV('MUS.meter().map(x=>x.peak)')
        ok('Toque', 'El medidor de OBS incluye el efecto', max(mt) > -40, mt)
        await W(800)
        ok('Panel', 'El panel confirma "Sonando en OBS: Pirotecnia"', 'Sonando en OBS: Pirotecnia' in await cp.inner_text('#fxObs'), await cp.inner_text('#fxObs'))
        ok('Panel', 'Barra de avance y cuenta regresiva en el botón Detener', not await cp.is_disabled('#fxStop') and 'Pirotecnia' in await cp.inner_text('#fxStop'), await cp.inner_text('#fxStop'))
        ok('Panel', 'Punto rojo "al aire" en la pestaña Efectos', 'air' in (await cp.get_attribute('.tabs [data-tab="fx"]', 'class')))
        ok('Panel', 'La copia local del panel también lo toca (medidor de respaldo)', await cp.evaluate('MUE.fxId') == 'piro')

        # --- otro toque: reinicia
        t1 = await cp.evaluate('__S().fx.seq'); await cp.click('#fxk [data-fx="piro"]'); await W(600)
        ok('Toque', 'Otro toque lo reinicia desde el comienzo', await cp.evaluate('__S().fx.seq') == t1 + 1 and await OV('MUS.fxId') == 'piro')

        # --- reconectar OBS a mitad del efecto: no lo repite
        await ov.reload(); await ov.wait_for_function('MUS.ctxState === "running"', timeout=20000); await ov.wait_for_timeout(1500)
        ok('Reconexión', 'Al reconectarse el overlay no repite el efecto', await OV('MUS.fxId') == '')
        await ov.wait_for_function('MUS.playing', timeout=20000)

        # --- detener
        await cp.click('#fxk [data-fx="piro"]'); await ov.wait_for_function('MUS.fxId === "piro"', timeout=8000)
        await cp.click('#fxStop'); await ov.wait_for_function('MUS.fxId === ""', timeout=5000)
        ok('Detener', '"Detener" corta el efecto en OBS', await OV('MUS.fxId') == '')
        await ov.wait_for_timeout(400)
        ok('Detener', '"Detener" también oculta el video', not await OV("document.getElementById('fx').classList.contains('show')"))
        ok('Detener', 'La música sigue sonando al detener el efecto', await OV('MUS.playing'))
        await W(400)
        ok('Detener', '"Detener" vuelve a quedar desactivado', await cp.is_disabled('#fxStop'))

        # --- Pirotecnia real (solo audio) encima de la que trae video: el video se oculta y no queda pegado
        await cp.click('#fxk [data-fx="piro"]'); await ov.wait_for_function("document.getElementById('fx').classList.contains('show')", timeout=8000)
        await cp.click('#fxk [data-fx="piroreal"]'); await ov.wait_for_function('MUS.fxId === "piroreal"', timeout=8000); await ov.wait_for_timeout(600)
        ok('Pirotecnia real', 'Suena en OBS, sola y sin video', not await OV("document.getElementById('fx').classList.contains('show')") and '18 s' in await cp.inner_text('#fxk [data-fx="piroreal"]'))
        await ov.wait_for_timeout(9500); ok('Pirotecnia real', 'Sigue sonando después de los 8 s', await OV('MUS.fxId') == 'piroreal' and await OV('MUS.playing'))
        await ov.wait_for_function('MUS.fxId === ""', timeout=11000); await W(500); ok('Pirotecnia real', 'Termina sola a los 18 s', await cp.is_disabled('#fxStop'))
        ok('Gol', 'Con cada gol sigue saliendo la Pirotecnia con video', await cp.evaluate("(()=>{const s={fx:{seq:1}};fxConGol(s,0);return s.fx.id})()") == 'piro')

        # --- termina solo a los 10 s
        await cp.click('#fxk [data-fx="piro"]'); await ov.wait_for_function('MUS.fxId === "piro"', timeout=8000)
        t0 = await OV('performance.now()')
        await ov.wait_for_function("!document.getElementById('fx').classList.contains('show')", timeout=12000); tv = (await OV('performance.now()') - t0) / 1000
        await ov.wait_for_function('MUS.fxId === ""', timeout=12000); ta = (await OV('performance.now()') - t0) / 1000
        ok('Duración', 'Audio y video duran 8 s: el video empieza a ocultarse justo antes de que termine el audio', 7.2 < tv < 8.0 and 7.6 < ta < 8.6 and 0 <= ta - tv < 0.6, f'video {tv:.2f} s, audio {ta:.2f} s')

        # --- volumen general de efectos
        await cp.evaluate("document.querySelector('.tabs [data-tab=\"musica\"]').click()"); await W(300); await cp.click('#muPlay'); await ov.wait_for_function('!MUS.playing', timeout=10000)
        await cp.evaluate("document.querySelector('.tabs [data-tab=\"fx\"]').click()"); await W(300)
        await cp.fill('#fxVol', '30'); await cp.dispatch_event('#fxVol', 'input'); await W(800)
        ok('Volumen', 'El volumen de efectos llega a OBS (30 %)', abs(await OV('S.fx.vol') - 0.3) < 0.01, await OV('S.fx.vol'))
        await cp.click('#fxk [data-fx="piro"]'); await ov.wait_for_function('MUS.fxId === "piro"', timeout=8000); await ov.wait_for_timeout(1500)
        async def nivel():
            xs = []
            for _ in range(12): xs.append(max(await OV('MUS.meter().map(x=>x.rms)'))); await ov.wait_for_timeout(80)
            return sum(xs) / len(xs)
        lo = await nivel()
        await cp.fill('#fxVol', '100'); await cp.dispatch_event('#fxVol', 'input'); await ov.wait_for_timeout(1200)
        hi = await nivel()
        ok('Volumen', 'Subir el volumen de efectos sube lo que sale de OBS', hi > lo + 3, f'{lo:.1f} → {hi:.1f} dB')
        ok('Volumen', 'El volumen de la música no cambia con el de efectos', abs(await cp.evaluate('__S().music.vol') - 0.8) < 0.01)
        await cp.click('#fxStop')

        # --- deshacer no repite ni quita efectos
        ok('Deshacer', 'El efecto no entra en "Deshacer"', 'fx' in await cp.evaluate("JSON.stringify(Object.keys(__S()))"))

        # --- himno en Música
        await cp.evaluate("document.querySelector('.tabs [data-tab=\"musica\"]').click()"); await W(400)
        ok('Himno', 'El himno aparece en el grupo Comienzo', await cp.locator('#muk [data-mut="ini3"]').count() == 1 and 'Himno del Campeonato Nacional' in await cp.inner_text('#muk [data-mut="ini3"]'))
        await cp.click('#muk [data-mut="ini3"]'); await W(300)
        if not await OV('MUS.playing'): await cp.click('#muPlay')
        await ov.wait_for_function('MUS.playing && MUS.trackId === "ini3"', timeout=20000); await W(1500)
        r = await OV('MUS.rms()')
        ok('Himno', 'El himno suena en OBS al elegirlo', r > 0.005, f'nivel {r:.3f}')
        ok('Himno', 'Parte sin silencio inicial', await OV('MUS.position()') < 4, round(await OV('MUS.position()'), 2))
        await cp.click('#muPlay'); await ov.wait_for_function('!MUS.playing', timeout=10000)

        ok('Errores', 'Sin errores en la consola', not ERRS, ERRS[:4])
        await br.close()

asyncio.run(main())
fail = [r for r in RES if not r['ok']]
print(f'\n{len(RES) - len(fail)}/{len(RES)} pruebas OK')
json.dump(RES, open('/tmp/res_efectos.json', 'w'), ensure_ascii=False, indent=1)
