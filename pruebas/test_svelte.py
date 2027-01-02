"""Interfaz del panel en Svelte: pestañas, secciones plegables, vistas previas, modo noche/día y puente con el código heredado."""
import asyncio, os
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'test2.py')).read().split('async def main')[0]
src = src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])', '    except Exception as e: ERRS.append("DELIVER " + str(e)[:200])')
ERRS = []; exec(src)
from playwright.async_api import async_playwright
U = 'http://localhost:8766'; RES = []
def ok(n, c, x=''):
    RES.append(bool(c)); print(('OK   ' if c else 'FALLA') + ' ' + n + (('  -> ' + str(x)[:300]) if x else ''), flush=True)
UIK = "JSON.parse(localStorage.getItem('pva2_ui_v1'))"
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        A = await br.new_context(viewport={'width': 1500, 'height': 1100}); await setup(A, ui_open=False)
        B = await br.new_context(viewport={'width': 1920, 'height': 1080}); await setup(B)
        ov = await B.new_page(); ov.on('pageerror', lambda e: ERRS.append('OV ' + str(e)))
        await ov.goto(U + '/overlay.html?sala=sv01'); await ov.wait_for_timeout(800)
        cp = await A.new_page(); cp.on('pageerror', lambda e: ERRS.append('CP ' + str(e)))
        await cp.goto(U + '/control.html?sala=sv01&nolock'); await cp.wait_for_timeout(2500)

        # ---- la página la dibuja Svelte, antes que el código heredado ----
        ok('La página viene de js/ui.js (el HTML solo trae los scripts)', await cp.evaluate("!!window.PVA_UI && document.querySelectorAll('section[data-sec]').length===30 && !!document.querySelector('header + main')"))
        ok('Cabecera y página quedan justo antes del script de la página (después del cliente MQTT)', await cp.evaluate("[...document.body.children].find(e=>e.tagName!=='SCRIPT').tagName==='HEADER' && document.querySelector('main').nextElementSibling.src.includes('js/panel.js') && document.querySelector('header').previousElementSibling.src.includes('js/mqtt.min.js')"))
        ok('El código heredado funciona (marcador y nombres pintados)', await cp.inner_text('#n1') != '' and await cp.inner_text('#roomCode') == 'sv01')

        # ---- pestañas ----
        ok('Primera vez: pestaña Pre-partido, solo su panel visible', await cp.evaluate("[...document.querySelectorAll('.tabpanel')].filter(p=>p.classList.contains('on')).map(p=>p.dataset.panel).join()") == 'pre')
        await cp.click('[data-tab="sys"]'); await cp.wait_for_timeout(150)
        ok('Clic en Sistema: cambia panel, botón activo y aria-selected', await cp.is_visible('#roomCode') and not await cp.is_visible('#ro1')
           and await cp.get_attribute('[data-tab="sys"]', 'aria-selected') == 'true' and await cp.get_attribute('[data-tab="pre"]', 'aria-selected') == 'false')
        ok('La pestaña queda guardada', await cp.evaluate(UIK + ".tab") == 'sys')

        # ---- secciones plegables ----
        await cp.click('[data-sec="sala"] h2.sh'); await cp.wait_for_timeout(150)
        st = await cp.evaluate("(()=>{const s=document.querySelector('[data-sec=sala]'),h=s.querySelector('h2');return [s.classList.contains('collapsed'),h.getAttribute('aria-expanded'),h.querySelector('.chev').textContent,s.classList.contains('wide'),s.classList.contains('lnksec')]})()")
        ok('Plegar una sección: clase, aria-expanded y flecha (conserva sus otras clases)', st == [True, 'false', '▸', True, True], st)
        ok('Al plegar se ve el resumen en el título', 'Sala sv01' in await cp.inner_text('#sum-sala'))
        await cp.focus('[data-sec="sala"] h2.sh'); await cp.keyboard.press('Enter'); await cp.wait_for_timeout(150)
        ok('Con el teclado (Enter) se vuelve a abrir', not await cp.evaluate("document.querySelector('[data-sec=sala]').classList.contains('collapsed')"))
        await cp.click('#expandAll'); await cp.wait_for_timeout(150)   # ⇕ con todo abierto: contrae
        cerr = await cp.evaluate("[...document.querySelectorAll('section[data-sec]')].filter(s=>s.classList.contains('collapsed')).map(s=>s.dataset.sec).join()")
        ok('⇕ "Contraer todo" pliega solo las secciones de la pestaña abierta', cerr == 'diseno,conexion,sala,respaldo,rendimiento,version', cerr)
        await cp.click('#expandAll'); await cp.wait_for_timeout(150)
        ok('⇕ "Expandir todo" las vuelve a abrir', await cp.evaluate("document.querySelectorAll('section.collapsed').length") == 0)
        await cp.click('[data-sec="respaldo"] h2.sh'); await cp.wait_for_timeout(150)

        # ---- vistas previas ----
        ok('Vista previa en vivo cargada con la sala', (await cp.get_attribute('#pvf', 'src') or '').startswith('overlay.html?preview&sala=sv01'))
        await cp.click('#pvTg'); await cp.wait_for_timeout(1200)   # el estado del jugador 3D se revisa cada 1 s
        ok('Ocultar la vista previa le quita la dirección (no consume recursos)', await cp.get_attribute('#pvf', 'src') is None
           and await cp.inner_text('#pvTg') == 'Mostrar' and await cp.is_visible('#pvOff') and 'abre la vista previa' in await cp.inner_text('#hpStat'))
        box = await cp.eval_on_selector('#pvBox2 .pvgrip', 'e=>{const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}')
        await cp.mouse.move(*box); await cp.mouse.down(); await cp.mouse.move(box[0] - 120, box[1], steps=5); await cp.mouse.up(); await cp.wait_for_timeout(150)
        w2 = await cp.evaluate("document.getElementById('pvBox2').offsetWidth")
        ok('Arrastrar la esquina agranda la pre-visualización y se guarda', 540 <= w2 <= 580 and await cp.evaluate(UIK + ".pvw2") == w2, w2)

        # ---- modo noche / día ----
        ok('Modo noche por omisión', await cp.evaluate("document.documentElement.dataset.tema===undefined") and await cp.inner_text('#temaBtn') == '🌙')
        await cp.click('#temaBtn'); await cp.wait_for_timeout(150)
        ok('Modo día: página, botón y guardado', await cp.evaluate("document.documentElement.dataset.tema==='dia' && localStorage.getItem('pva2_tema')==='dia'") and await cp.inner_text('#temaBtn') == '☀️')
        col = await cp.evaluate("(()=>{const c=s=>getComputedStyle(document.querySelector(s));return [c('.tabs button.on').color, c('.tabs button.on').backgroundColor]})()")
        ok('Modo día: el nombre de la pestaña activa se lee (letra oscura sobre fondo claro)', col[0] != col[1] and col[0] not in ('rgb(255, 255, 255)',), col)

        # ---- puente con el código heredado: el estado se conserva al recargar ----
        await cp.evaluate("PVA_UI.estado.tdProf='ini'; PVA_UI.guardar()")
        await cp.reload(); await cp.wait_for_timeout(2500)
        r = await cp.evaluate("[document.documentElement.dataset.tema, document.querySelector('[data-tab=sys]').classList.contains('on'), document.querySelector('[data-sec=respaldo]').classList.contains('collapsed'), document.getElementById('pvf').getAttribute('src'), document.getElementById('pvBox2').offsetWidth, PVA_UI.estado.tdProf]")
        ok('Al recargar se conserva todo: tema, pestaña, sección plegada, vista oculta, ancho y datos del código heredado', r == ['dia', True, True, None, w2, 'ini'], r)
        await cp.click('#pvTg'); await cp.wait_for_timeout(300)
        ok('Mostrar la vista previa otra vez la vuelve a cargar', (await cp.get_attribute('#pvf', 'src') or '').startswith('overlay.html?preview&sala=sv01'))
        await cp.click('#temaBtn'); await cp.wait_for_timeout(150)
        ok('Vuelve a modo noche', await cp.evaluate("document.documentElement.dataset.tema===undefined && localStorage.getItem('pva2_tema')==='noche'"))

        # ---- secciones pasadas a Svelte (etapa S3): listas del panel al día ----
        await cp.click('[data-tab="live"]'); await cp.wait_for_timeout(200)
        await cp.click('[data-pen="1,g"]'); await cp.click('[data-pen="1,m"]'); await cp.click('[data-pen="2,g"]'); await cp.wait_for_timeout(400)
        dots = await cp.evaluate("[...document.querySelectorAll('#pdots1 i')].slice(0,2).map(i=>i.className+i.textContent).join('|')")
        ok('Penales: los círculos del panel se actualizan', dots == 'g✓|m✕' and await cp.inner_text('#pcnt1') == '1' and await cp.inner_text('#pcnt2') == '1', dots)
        await cp.click('[data-goal="1"]'); await cp.wait_for_timeout(400)
        ok('Goleadores: el gol aparece en la lista del panel', await cp.locator('#gList1 .gr').count() >= 1)
        await cp.click('#tIntro'); await cp.wait_for_timeout(300)
        ok('Mostrar en pantalla: 1er toque prepara (amarillo), sin texto encima de la VISTA PREVIA', 'pv' in (await cp.get_attribute('#tIntro', 'class')) and await cp.locator('#pvwTag').count() == 0)
        await cp.wait_for_timeout(600); await cp.click('#tIntro'); await ov.wait_for_timeout(800)
        ok('Mostrar en pantalla: 2º toque sale al aire', 'on' in (await cp.get_attribute('#tIntro', 'class')).split() and await ov.is_visible('#intro'))
        await cp.click('#tIntro'); await cp.wait_for_timeout(300)
        await cp.click('[data-tab="com"]'); await cp.click('[data-fmv="pre"]'); await cp.wait_for_timeout(200)
        await cp.fill('#ro1', '1 JUAN PEREZ - ARQUERO\n9 LUIS SOTO - DELANTERO'); await cp.wait_for_timeout(400)
        ok('Formaciones: el plantel pegado arma la lista de jugadores', await cp.locator('#plst1 .pr').count() == 2 and '2 jugadores' in await cp.inner_text('#rc1'))
        await cp.select_option('#xi1 [data-slot="gk0"] select', '0'); await cp.wait_for_timeout(400)
        ok('Formaciones: elegir arquero completa número y nombre', await cp.input_value('#xi1 [data-slot="gk0"] input.nm') == 'JUAN PEREZ')
        await cp.click('[data-tab="pre"]'); await cp.wait_for_timeout(200)
        await cp.click('[data-hrmv="staff,-1"]'); await cp.wait_for_timeout(300)
        orden = await cp.evaluate("[...document.querySelectorAll('#hgCats [data-hgrow]')].map(e=>e.dataset.hgrow).join()")
        ok('Holograma: mover una fila reordena también las categorías del panel', orden == 'path,staff,scorers', orden)
        await cp.click('[data-hrmv="staff,1"]'); await cp.wait_for_timeout(200)

        # ---- Tanda y Música (S3, últimas secciones) ----
        await cp.click('[data-tab="tanda"]'); await cp.wait_for_timeout(300)
        await cp.click('#tdProfs [data-tdprof="ent"]'); await cp.wait_for_timeout(400)   # (arriba quedó guardado "Comienzo")
        n_ent = await cp.locator('#tdList .bl').count()
        await cp.click('#tdProfs [data-tdprof="ini"]'); await cp.wait_for_timeout(400)
        n_ini = await cp.locator('#tdList .bl').count()
        ok('Tanda: cambiar de perfil cambia la lista de bloques', n_ent > 0 and n_ini > 0 and n_ini != n_ent and 'on' in (await cp.get_attribute('[data-tdprof="ini"]', 'class')).split(), (n_ent, n_ini))
        await cp.click('#tdProfs [data-tdprof="ent"]'); await cp.wait_for_timeout(300)
        await cp.click('#tdk [data-tds="ed"]'); await cp.wait_for_timeout(200)
        await cp.fill('#tdLabel', 'Bloque de prueba'); await cp.wait_for_timeout(400)
        ok('Tanda: el nombre editado aparece en la lista y en el selector', 'Bloque de prueba' in await cp.inner_text('#tdList .bl:nth-child(1) .nm') and 'Bloque de prueba' in await cp.inner_text('#tdSel'))
        await cp.click('#tdk [data-tds="ctl"]'); await cp.wait_for_timeout(200)
        await cp.click('[data-tab="musica"]'); await cp.wait_for_timeout(300)
        await cp.click('#muPlay'); await cp.wait_for_timeout(500)
        ok('Música: Reproducir cambia a Detener y marca la pestaña', await cp.inner_text('#muPlay') == '⏹ Detener' and 'air' in (await cp.get_attribute('[data-tab="musica"]', 'class')).split())
        await cp.click('#muPlay'); await cp.wait_for_timeout(400)

        # ---- overlay de OBS en Svelte (etapa S4) ----
        ids = await ov.evaluate("[...document.body.children].filter(e=>e.tagName!=='SCRIPT').map(e=>e.id).join()")
        ok('Overlay: los gráficos los dibuja Svelte, en el mismo orden de siempre', ids.startswith('bug,cardNote,subNote,goal,intro,result,hg,champ,luFj,lineup,pens,nosala,lower,per,tanda,wipe,tflash,np'), ids)

        # ---- el panel sigue mandando a OBS ----
        await cp.click('[data-tab="live"]'); await cp.click('[data-goal="2"]'); await ov.wait_for_timeout(700)
        ok('Gol desde la interfaz nueva llega a OBS', await ov.inner_text('#s2') == '1')
        pe = [e for e in ERRS if not e.startswith('DELIVER')]   # (al recargar, el simulador de MQTT pierde las páginas viejas: no es un error del panel)
        ok('Sin errores en la página', not pe, pe[:3])
        await br.close()
    print(f'\nRESUMEN {sum(RES)}/{len(RES)}')
asyncio.run(main())
