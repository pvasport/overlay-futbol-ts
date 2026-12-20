"""Prueba en WebKit (el motor de Safari y de todos los navegadores del iPhone). Corre en GitHub Actions
(.github/workflows/pruebas-webkit.yml), donde sí se puede descargar WebKit. Celular en diseño Táctil + overlay."""
import asyncio, os, json, sys
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'test2.py')).read().split('async def main')[0]
src = src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])', '    except Exception as e: ERRS.append("DELIVER " + str(e)[:200])')
ERRS = []; exec(src)
from playwright.async_api import async_playwright
U = os.environ.get('URL_PRUEBAS', 'http://localhost:8766'); RES = []
def ok(n, c, x=''):
    RES.append(bool(c)); print(('OK   ' if c else 'FALLA') + ' ' + n + (('  -> ' + str(x)[:300]) if x else ''), flush=True)
async def main():
    async with async_playwright() as p:
        # NAVEGADOR=chromium solo para revisar la prueba en un equipo sin WebKit
        br = await (p.chromium.launch(executable_path='/usr/bin/google-chrome') if os.environ.get('NAVEGADOR') == 'chromium' else p.webkit.launch())
        M = await br.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True); await setup(M, ui_open=False)
        await M.add_init_script("try{localStorage.setItem('pva2_diseno',JSON.stringify({d:'clasico',auto:true}))}catch(e){}")
        B = await br.new_context(viewport={'width': 1920, 'height': 1080}); await setup(B)
        ov = await B.new_page(); ov.on('pageerror', lambda e: ERRS.append('OV ' + str(e)))
        await ov.goto(U + '/overlay.html?sala=wk01'); await ov.wait_for_timeout(1500)
        cm = await M.new_page(); cm.on('pageerror', lambda e: ERRS.append('CM ' + str(e)))
        await cm.goto(U + '/control.html?sala=wk01&nolock&debug'); await cm.wait_for_timeout(3500)
        SM = lambda e: cm.evaluate('(() => { const S = __S(); return ' + e + '; })()')
        ok('WebKit: el panel carga en diseño Táctil en el celular', await cm.evaluate('document.documentElement.dataset.diseno') == 'tactil')
        await cm.evaluate("PVA_UI.estado.tab='live'; PVA_UI.guardar()"); await cm.wait_for_timeout(400)
        g = await SM('S.team1.score')
        await cm.tap('[data-dz="gol1"]'); await cm.wait_for_timeout(1500)
        ok('WebKit: ¡GOL! suma y llega al overlay', await SM('S.team1.score') == g + 1 and str(g + 1) in await ov.inner_text('#bug'))
        await cm.tap('[data-per-t="2T"]'); await cm.tap('[data-add-t="3"]'); await cm.wait_for_timeout(500)
        ok('WebKit: periodo y tiempo agregado', await SM('[S.period, S.added]') == ['2T', 3])
        await cm.tap('[data-tecla="tResult"]'); await cm.wait_for_timeout(300); await cm.tap('[data-tecla="tResult"]'); await cm.wait_for_timeout(800)
        ok('WebKit: un gráfico sale al aire con dos toques', await SM('S.show.result') is True)
        box = await cm.locator('[data-dz="desliza"]').bounding_box(); riel = await cm.locator('.dz-desliza').bounding_box()
        await cm.mouse.move(box['x'] + 20, box['y'] + 20); await cm.mouse.down(); await cm.mouse.move(riel['x'] + riel['width'] - 10, box['y'] + 20, steps=8); await cm.mouse.up(); await cm.wait_for_timeout(3000)
        ok('WebKit: deslizar lanza la tanda', await SM('!!(S.tanda && S.tanda.on)'), [box, riel, await cm.evaluate('[scrollY, innerHeight]'), await cm.evaluate("document.elementFromPoint(%d, %d)?.className" % (box['x'] + 20, box['y'] + 20))])
        ok('WebKit: con la tanda al aire el celular no carga audio', await cm.evaluate('[MUE.bufs.size, MUE.raw.size]') == [0, 0])
        # ---- iPad (Safari): pestaña Comentarista, vertical y horizontal ----
        XI = {'gk': [{'num': '1', 'name': 'JUAN PÉREZ'}], 'def': [{'num': str(i), 'name': 'DEFENSA NÚMERO ' + str(i)} for i in range(2, 6)],
              'mid': [{'num': str(i), 'name': 'MEDIOCAMPISTA LARGO ' + str(i)} for i in range(6, 10)], 'fwd': [{'num': '10', 'name': 'MATÍAS ROJAS'}, {'num': '11', 'name': 'LUIS VERA'}, {'num': '', 'name': ''}]}
        for nom, w, h in (('vertical', 820, 1180), ('horizontal', 1180, 820)):
            I = await br.new_context(viewport={'width': w, 'height': h}, is_mobile=True, has_touch=True); await setup(I, ui_open=False)
            await I.add_init_script("try{localStorage.setItem('pva2_diseno',JSON.stringify({d:'clasico',auto:false}))}catch(e){}")
            ip = await I.new_page(); ip.on('pageerror', lambda e: ERRS.append('IP ' + str(e)))
            await ip.goto(U + '/control.html?sala=wk02&nolock&debug'); await ip.wait_for_timeout(3000)
            await ip.evaluate("(()=>{const S=__S(); for (const t of [S.team1,S.team2]) { t.formation='4-4-2'; t.xi=%s; t.subs=[{num:'12',name:'PEDRO DÍAZ'},{num:'13',name:'ANA SOTO'},{num:'14',name:'LUIS ROJAS'}]; } __commit(); PVA_UI.estado.tab='com'; PVA_UI.guardar();})()" % json.dumps(XI)); await ip.wait_for_timeout(800)
            r = await ip.evaluate("""(()=>{const a=document.querySelector('[data-cmeq="1"]').getBoundingClientRect(),b=document.querySelector('[data-cmeq="2"]').getBoundingClientRect();
              const m=[0,1,2,3].map(i=>document.querySelector('[data-cmj="1-mid'+i+'"]').getBoundingClientRect());
              return {lado:a.right<=b.left&&Math.abs(a.top-b.top)<5, ancho:document.documentElement.scrollWidth<=innerWidth+1, pisa:m.some((x,i)=>i&&x.left<m[i-1].right), dos:!!document.querySelector('[data-cmj="1-mid0"] .n2')}})()""")
            ok(f'iPad {nom} (WebKit): dos canchas lado a lado, sin desplazarse hacia el costado', r['lado'] and r['ancho'], r)
            ok(f'iPad {nom} (WebKit): nombres en dos líneas y la línea de 4 medios no se pisa', r['dos'] and not r['pisa'], r)
            await ip.tap('[data-cmj="1-def0"]'); await ip.wait_for_timeout(300)
            mb = await ip.evaluate("(()=>{const r=document.querySelector('[data-cmmenu=\"1\"]').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth})()")
            ok(f'iPad {nom} (WebKit): el menú del jugador aparece completo en pantalla', mb)
            await ip.tap('[data-cmop="1-s0"]'); await ip.wait_for_timeout(120); await ip.tap('[data-cmop="1-s0"]'); await ip.wait_for_timeout(800)
            ok(f'iPad {nom} (WebKit): el doble toque confirma el cambio sin hacer zoom', await ip.evaluate("__S().team1.xi.def[0].name") == 'PEDRO DÍAZ' and await ip.evaluate("visualViewport.scale") == 1)
            await ip.tap('[data-pvlado]'); await ip.wait_for_timeout(300)
            ok(f'iPad {nom} (WebKit): las vistas previas se ocultan hacia el costado', not await ip.is_visible('.colpv'))
            await I.close()
        pe = [e for e in ERRS if not e.startswith('DELIVER')]
        ok('WebKit: sin errores en el panel ni en el overlay', not pe, pe[:3])
        await br.close()
    print(f'\nRESUMEN {sum(RES)}/{len(RES)}')
    sys.exit(0 if all(RES) else 1)
asyncio.run(main())
