"""Cambios del 23-dic: pirotecnia con el gol, consola (GOL sin abreviatura, ✕ Tarjetas, ⟲ Reiniciar, periodos), jugador 3D
en la formación, colores del propio equipo, AL AIRE / VISTA PREVIA, penales en una fila, solo la tanda activa y textos de
ayuda ocultos en teléfono y tablet."""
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
        B = await br.new_context(viewport={'width': 1920, 'height': 1080}); await setup(B)
        ov = await B.new_page(); ov.on('pageerror', lambda e: ERRS.append('OV ' + str(e)))
        await ov.goto(U + '/overlay.html?sala=vv01')
        cp = await A.new_page(); cp.on('pageerror', lambda e: ERRS.append('CP ' + str(e)))
        await cp.add_init_script("try{localStorage.setItem('pva2_ui_v1',JSON.stringify({tab:'live',secs:{},pv:true,pv2:true}));localStorage.setItem('pva2_diseno',JSON.stringify({d:'consola'}))}catch(e){}")
        await cp.goto(U + '/control.html?nolock&sala=vv01&debug'); await cp.wait_for_timeout(3500)
        W = cp.wait_for_timeout; OV = ov.evaluate
        await ov.wait_for_function('MUS.ctxState === "running"', timeout=20000)

        # ---- nombres de las ventanas ----
        heads = await cp.eval_on_selector_all('.pvhead b', 'e=>e.map(x=>x.textContent.trim())')
        ok('Vistas', 'Las ventanas se llaman AL AIRE y VISTA PREVIA', heads == ['AL AIRE', 'VISTA PREVIA'], heads)

        # ---- consola ----
        ok('Consola', '¡GOL! sin la abreviatura', [t.strip() for t in await cp.eval_on_selector_all('[data-vivo="consola"] .dz-gol', 'e=>e.map(x=>x.textContent)')] == ['⚽ ¡GOL!', '⚽ ¡GOL!'])
        pers = await cp.eval_on_selector_all('[data-per-c]', 'e=>e.map(x=>x.dataset.perC)')
        ok('Consola', 'Selector de periodo (1T, 2T…) en la consola', '1T' in pers and '2T' in pers, pers)
        await cp.click('[data-per-c="2T"]'); await W(600)
        ok('Consola', 'Elegir 2T desde la consola', await cp.evaluate('__S().period') == '2T')
        await cp.click('[data-dz="reloj"]'); await W(1500); await cp.click('[data-dz="reloj"]'); await W(300)
        await cp.click('[data-dz="relojcero"]'); await W(200)
        ok('Consola', '⟲ Reiniciar pide confirmación (doble toque)', await cp.evaluate('__S().clock.baseMs') > 0)
        await cp.click('[data-dz="relojcero"]'); await W(500)
        ok('Consola', '⟲ Reiniciar deja el reloj en cero', await cp.evaluate('[__S().clock.baseMs, __S().clock.running]') == [0, False])
        await cp.evaluate("document.querySelector('.dz-am').click(); document.querySelector('.dz-am').click(); document.querySelector('.dz-ro').click()"); await W(500)
        ok('Consola', 'Tarjetas sumadas', await cp.evaluate('[__S().team1.yellow, __S().team1.red]') == [2, 1])
        await cp.click('[data-dz="tcero1"]'); await W(200); await cp.click('[data-dz="tcero1"]'); await W(600)
        ok('Consola', '✕ Tarjetas (doble toque) deja en cero las del equipo', await cp.evaluate('[__S().team1.yellow, __S().team1.red]') == [0, 0])

        # ---- pirotecnia con el gol ----
        await cp.click('[data-dz="gol1"]'); t0 = await cp.evaluate('Date.now()'); await W(1200)
        ok('Gol', 'El gol se ve al tiro; la pirotecnia todavía no (espera 2 s)', await cp.evaluate('__S().team1.score') == 1 and await OV('MUS.fxId') == '')
        await ov.wait_for_function('MUS.fxId === "piro"', timeout=5000); dt = (await cp.evaluate('Date.now()') - t0) / 1000
        ok('Gol', 'La pirotecnia parte sola 2 s después del ¡GOL!', 1.7 < dt < 3.0, f'{dt:.2f} s')
        await ov.wait_for_function("document.getElementById('fx').classList.contains('show')", timeout=4000)
        ok('Gol', 'Con su video', True)
        await ov.wait_for_timeout(9000)
        await cp.click('[data-dz="gol2"]'); await W(600); await cp.click('[data-dz="menos2"]'); await W(2500)
        ok('Gol', 'Si se quita el gol antes de 2 s, no sale la pirotecnia', await OV('MUS.fxId') == '' and await cp.evaluate('__S().team2.score') == 0)
        await cp.evaluate("PVA_UI.estado.tab='fx'; PVA_UI.guardar()"); await W(500)
        await cp.uncheck('#fxGol'); await W(500)
        await cp.evaluate("PVA_UI.estado.tab='live'; PVA_UI.guardar()"); await W(400)
        await cp.click('[data-dz="gol2"]'); await W(3000)
        ok('Gol', 'Con "Pirotecnia con cada gol" apagado, el gol no la lanza', await OV('MUS.fxId') == '' and await cp.evaluate('__S().team2.score') == 1)

        # ---- colores del propio equipo y jugador 3D en la formación ----
        await cp.evaluate("PVA_UI.estado.tab='pre'; PVA_UI.guardar()"); await W(600)
        ok('Colores', 'Ya no está "Colores de Campeón, Penales y Formación"', await cp.locator('[data-kit]').count() == 0)
        await cp.select_option('[data-ptliga="0"]', 'aso/forestal'); await W(400)
        await cp.select_option('[data-eqsel="1"]', 'eq/forestal/tranque-vergara'); await W(800)
        await cp.evaluate("PVA_UI.estado.tab='com'; PVA_UI.estado.fmv='pre'; PVA_UI.guardar()"); await W(600)   # Formación → Prepartido
        await cp.select_option('[data-j3d="1"]', 'domina'); await W(800)
        await cp.evaluate("(()=>{const S=__S(); S.show.lineup=1; commit()})()"); await ov.wait_for_timeout(2500)
        w = await OV('JSON.stringify({t:p3dW.team, m:p3dW.modo, s:p3dW.side})')
        ok('3D', 'La formación lleva el jugador 3D dominando el balón, a la derecha', json.loads(w) == {'t': 1, 'm': 'domina', 's': 'formacion'}, w)
        ok('3D', 'La tarjeta se corre a la izquierda y no va la foto', 'fjD' in (await ov.get_attribute('#lineup', 'class')).split())
        await cp.select_option('[data-j3d="1"]', 'celebra'); await ov.wait_for_timeout(1500)
        ok('3D', 'Celebrando (brazos arriba)', await OV('p3dW.modo') == 'celebra')
        kc = await OV("getComputedStyle(document.getElementById('lineup')).getPropertyValue('--kc').trim()")
        ok('Colores', 'Los círculos de la formación usan los colores del equipo (no los de Quillota)', kc and kc.upper() != '#1E4FB8', kc)
        await cp.select_option('[data-j3d="1"]', ''); await ov.wait_for_timeout(1200)
        ok('3D', 'Ninguno: sin jugador en la formación', await OV('p3dW.team') == 0)
        await cp.evaluate("(()=>{const S=__S(); S.show.lineup=0; commit()})()"); await W(800)

        # ---- penales ----
        await cp.evaluate("PVA_UI.estado.tab='live'; PVA_UI.estado.dzMas=true; PVA_UI.guardar()"); await W(600)
        est = await cp.eval_on_selector_all('[data-pstyle]', 'e=>e.map(x=>x.textContent.trim())')
        ok('Penales', 'Estilos "Central" y "Barra TV"', est == ['⚔️ Central', '📺 Barra TV'], est)
        tops = await cp.eval_on_selector_all('[data-pen="1,g"], [data-pen="1,m"], [data-undo="1"]', 'e=>e.map(x=>Math.round(x.getBoundingClientRect().top))')
        ok('Penales', 'Gol, Falló y deshacer en la misma fila', len(set(tops)) == 1, tops)

        # ---- teléfono: textos de ayuda ocultos, penales y estilos en una fila ----
        T = await br.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True); await setup(T)
        ph = await T.new_page(); ph.on('pageerror', lambda e: ERRS.append('PH ' + str(e)))
        await ph.add_init_script("try{localStorage.setItem('pva2_ui_v1',JSON.stringify({tab:'live',secs:{},dzMas:true}));localStorage.setItem('pva2_diseno',JSON.stringify({d:'clasico'}))}catch(e){}")
        await ph.goto(U + '/control.html?nolock&sala=vv01&debug'); await ph.wait_for_timeout(3500)
        ok('Teléfono', 'Penales: sin "Diseño en pantalla"', not await ph.is_visible('.pstyle .solopc'))
        st = await ph.eval_on_selector_all('[data-pstyle]', 'e=>e.map(x=>Math.round(x.getBoundingClientRect().top))')
        ok('Teléfono', 'Penales: Central y Barra TV en la misma fila', len(set(st)) == 1, st)
        tops = await ph.eval_on_selector_all('[data-pen="1,g"], [data-pen="1,m"], [data-undo="1"]', 'e=>e.map(x=>Math.round(x.getBoundingClientRect().top))')
        ok('Teléfono', 'Penales: Gol, Falló y deshacer en la misma fila', len(set(tops)) == 1, tops)
        await ph.evaluate("PVA_UI.estado.tab='musica'; PVA_UI.guardar()"); await ph.wait_for_timeout(600)
        vis = await ph.evaluate("[...document.querySelectorAll('[data-panel=\"musica\"] .solopc')].map(e=>e.offsetParent!==null)")
        ok('Teléfono', 'Música: sin los textos de ayuda', vis and not any(vis), vis)
        await ph.evaluate("PVA_UI.estado.tab='tanda'; PVA_UI.guardar()"); await ph.wait_for_timeout(600)
        vis = await ph.evaluate("[...document.querySelectorAll('[data-panel=\"tanda\"] .solopc')].map(e=>e.offsetParent!==null)")
        ok('Teléfono', 'Tandas: sin los textos de ayuda', vis and not any(vis), vis)
        await cp.evaluate("PVA_UI.estado.tab='musica'; PVA_UI.guardar()"); await W(600)
        ok('Computador', 'En el computador los textos de ayuda siguen', await cp.is_visible('[data-panel="musica"] .solopc'))

        # ---- tandas: solo la del partido activo ----
        await cp.evaluate("PVA_UI.estado.tab='pre'; PVA_UI.guardar()"); await W(400)
        n0 = await cp.evaluate('__S().partidos.length')
        await cp.click('#ptNuevo'); await W(1200)
        await cp.evaluate("PVA_UI.estado.tab='tanda'; PVA_UI.guardar()"); await W(600)
        filas = await cp.locator('[data-tdfila]').count()
        ok('Tandas', 'Con un partido activo solo se ve su tanda', await cp.evaluate('__S().partidos.length') == n0 + 1 and filas == 1, filas)
        ok('Tandas', 'Es la del partido activo, abierta', '● Activa' in (await cp.text_content('[data-tdfila="0"] .pthead') or '') and await cp.is_visible('#tdPw'))

        # ---- versión: se ve, se revisa y se actualiza ----
        await cp.evaluate("PVA_UI.estado.tab='sys'; PVA_UI.guardar()"); await W(600)
        ver = await cp.evaluate('STATE_VERSION')
        ok('Versión', 'Sistema → Versión muestra la versión de este panel', await cp.inner_text('#verActual') == ver, ver)
        await cp.click('#verBuscar'); await W(1500)
        ok('Versión', '"Buscar actualización": es la última', await cp.inner_text('#verPub') == ver and await cp.locator('#verAct').count() == 0)
        async def nueva(route):
            r = await route.fetch(); t = (await r.text()).replace('panel.js?v=' + ver, 'panel.js?v=29991231-01')
            await route.fulfill(response=r, body=t)
        await cp.route('**/control.html', nueva)
        await cp.click('#verBuscar'); await W(1500)
        ok('Versión', 'Si hay una publicada más nueva, ofrece "Actualizar"', await cp.inner_text('#verPub') == '29991231-01' and await cp.is_visible('#verAct'))
        await cp.unroute('**/control.html')
        async with cp.expect_navigation(timeout=15000): await cp.click('#verAct')
        await cp.wait_for_timeout(3000)
        ok('Versión', '"Actualizar" recarga el panel (sin perder la sala)', 'sala=vv01' in cp.url and await cp.evaluate('STATE_VERSION') == ver)

        pe = [e for e in ERRS if not e.startswith('DELIVER') and 'WebGL' not in e and 'P3D' not in e]
        ok('Errores', 'Sin errores en la consola', not pe, pe[:4])
        await br.close()

asyncio.run(main())
fail = [r for r in RES if not r['ok']]
print(f'\n{len(RES) - len(fail)}/{len(RES)} pruebas OK')
json.dump(RES, open('/tmp/res_vivo2.json', 'w'), ensure_ascii=False, indent=1)
