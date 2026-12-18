"""Pre-partido con un contenedor por partido: filas (una abierta a la vez) con Ajustes, Equipos, Formaciones,
Holograma, Textos y Colores dentro; ＋ Crear partido (en blanco) y ⇕ en la barra; Formaciones / Holograma /
Campeonato por partido (botones de "Mostrar en pantalla", sección Campeón, gráfico al aire, tanda que los salta y
lo indica); abreviaturas de hasta 12 letras."""
import asyncio, os
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src=src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])','    except Exception as e: ERRS.append("DELIVER "+str(e)[:200])')
ERRS=[]; exec(src)
from playwright.async_api import async_playwright
U='http://localhost:8766'; RES=[]
def ok(n,c,x=''):
    RES.append(c); print(('OK   ' if c else 'FALLA')+' '+n+(('  -> '+str(x)) if x else ''))
# Plan de una tanda de prueba (resumen → formación → cortina) en modo automático, justo después del primer bloque.
PLAN = """(()=>{const b=t=>Object.assign(TND_block(t),{on:true}), B=[b('res'),b('xi'),b('close')], T={g:{endOff:true},blocks:B,profiles:{ent:{blocks:B}}};
 const S=structuredClone(__S()); S.tanda={on:true,mode:'auto',cur:B[0].id,at:1000,run:1000,prof:'ent'};
 return [TND_plan(T,S,1000+TND_segDur(B[0])+50).idx, TND_total(T,S).n];})()"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        A=await b.new_context(viewport={'width':1300,'height':2800}); await setup(A)
        B=await b.new_context(viewport={'width':1920,'height':1080}); await setup(B)
        ov=await B.new_page(); ov.on('pageerror',lambda e:ERRS.append('OV '+str(e))); await ov.goto(U+'/overlay.html?sala=cn01&preview')
        cp=await A.new_page(); cp.on('pageerror',lambda e:ERRS.append('CP '+str(e))); await cp.goto(U+'/control.html?sala=cn01&nolock&debug'); await cp.wait_for_timeout(3000)
        W=cp.wait_for_timeout; E=cp.evaluate; tab=lambda t: cp.click(f'.tabs [data-tab="{t}"]')
        await tab('pre'); await W(300)

        # ---- filas ----
        ok('Pre-partido: solo la lista de partidos; el DEFAULT (activo) viene abierto con sus 7 partes', await cp.locator('[data-panel="pre"] > section[data-sec]').count() == 1 and await E("[...document.querySelectorAll('[data-partido=\"0\"] section[data-sec]')].map(s=>s.dataset.sec).join()") == 'ptajustes,equipos,formaciones,holograma,textos,lower,colores')
        ok('＋ Crear partido y ⇕ en la barra (un solo botón para expandir y contraer)', await cp.is_visible('.uibar #ptNuevo') and await cp.locator('.uibar #expandAll').count() == 1 and await cp.locator('#collapseAll').count() == 0)
        await cp.click('section[data-sec="colores"] [data-pal="3"]'); await W(500)
        cDef = await E("JSON.stringify(__S().colors)")
        await cp.click('#ptNuevo'); await W(600)
        r = await E("(()=>{const d=__S().partidos[1].datos;return [__S().partidos.length, d.team1.name, d.team2.name, JSON.stringify(d.colors)===JSON.stringify(DEFAULT_STATE.colors), JSON.stringify(d.colors)!==" + repr(cDef) + "]})()")
        ok('Crear partido: nuevo en blanco (equipos vacíos, colores por omisión, no los del DEFAULT)', r == [2, '', '', True, True], r)
        ok('Una fila abierta a la vez: la nueva se abre y el DEFAULT se cierra', await cp.locator('[data-sec="partidos"] .ptfila.abierta').count() == 1 and await cp.locator('[data-partido="1"].abierta').count() == 1)
        await cp.fill('section[data-sec="equipos"] [data-f="team1.name"]', 'Everton'); await W(600)
        ok('Lo que se edita en la fila es de ese partido', await E("[__S().partidos[1].datos.team1.name, __S().team1.name !== 'Everton']") == ['Everton', True])
        await cp.click('[data-ptabrir="1"]'); await W(300)
        ok('Tocar la cabecera cierra la fila', await cp.locator('[data-sec="partidos"] .ptfila.abierta').count() == 0)
        await cp.click('#expandAll'); await W(300)
        ok('⇕ en Pre-partido: abre la fila del partido activo', await cp.locator('[data-partido="0"].abierta').count() == 1)
        await cp.click('#expandAll'); await W(300)
        ok('⇕ otra vez: cierra las filas', await cp.locator('[data-sec="partidos"] .ptfila.abierta').count() == 0)
        await cp.click('[data-ptabrir="0"]'); await W(300)

        # ---- abreviatura de 12 letras ----
        await cp.fill('section[data-sec="equipos"] [data-f="team1.abbr"]', 'TRANQUEVERGARA'); await W(1200)
        ok('Abreviatura: hasta 12 letras', await E("__S().team1.abbr") == 'TRANQUEVERGA')
        fs = await ov.evaluate("parseInt(getComputedStyle(document.querySelector('#bug .abbr')).fontSize)")
        ok('OBS: la abreviatura de 12 letras se achica (cabe en el marcador)', 'TRANQUEVERGA' in await ov.inner_text('#bug') and 18 <= fs <= 22, fs)

        # ---- formaciones / holograma / campeonato ----
        await tab('live'); await W(300)
        await cp.click('#tLu1'); await W(150); await cp.click('#tLu1'); await W(800)
        ok('Formación local al aire', await E("__S().show.lineup") == 1)
        await tab('pre'); await W(200)
        await cp.uncheck('[data-ptopc="0|form"]'); await cp.uncheck('[data-ptopc="0|holo"]'); await cp.uncheck('[data-ptopc="0|camp"]'); await W(700)
        ok('Apagar Formaciones en el partido activo saca la formación de pantalla', await E("[__S().show.lineup, __S().partidos[0].form, __S().partidos[0].holo, __S().partidos[0].camp]") == [0, False, False, False])
        ok('Sin formaciones ni holograma: sus secciones no aparecen en la fila', await E("[...document.querySelectorAll('[data-partido=\"0\"] section[data-sec]')].map(s=>s.dataset.sec).join()") == 'ptajustes,equipos,textos,lower,colores')
        await tab('live'); await W(300)
        ok('Mostrar en pantalla: sin botones de Formación, Holograma ni Campeón', all([await cp.locator(x).count() == 0 for x in ['#tLu1', '#tLu2', '#tHg1', '#tHg2', '#tChM1', '#tChM2']]) and await cp.locator('#tBug').count() == 1)
        ok('Durante el partido: la sección Campeón se oculta', await cp.locator('section[data-sec="campeon"]').count() == 0)
        r = await E(PLAN)
        ok('Tanda automática: salta el bloque de formación (pasa a la cortina) y no lo cuenta en el total', r == [2, 2], r)
        await tab('tanda'); await W(300)
        await cp.click('[data-tdprof="ini"]'); await cp.click('[data-tds="ctl"]'); await W(400)   # Comienzo: camino a la final y formaciones
        av = await E("[...document.querySelectorAll('.treq')].map(e=>e.textContent)")
        ok('Tanda: los bloques de formación / camino / campeón dicen que están deshabilitados en el partido', av and all('Deshabilitado en el partido' in x for x in av), av)
        await tab('pre'); await W(200)
        await cp.check('[data-ptopc="0|form"]'); await cp.check('[data-ptopc="0|holo"]'); await cp.check('[data-ptopc="0|camp"]'); await W(600)
        await tab('live'); await W(300)
        ok('Al volver a activarlos: vuelven los botones y la sección Campeón', all([await cp.locator(x).count() == 1 for x in ['#tLu1', '#tHg2', '#tChM1']]) and await cp.locator('section[data-sec="campeon"]').count() == 1)
        r = await E(PLAN)
        ok('Tanda automática: con formaciones, el bloque vuelve a correr', r == [1, 3], r)
        await tab('tanda'); await W(400)
        av = await E("[...document.querySelectorAll('.treq')].map(e=>e.textContent)")
        ok('Tanda: indica "Habilitado en el partido"', av and all('Habilitado en el partido' in x for x in av), av)
        await tab('pre'); await W(200)
        await cp.click('[data-ptabrir="1"]'); await W(300)
        await cp.uncheck('[data-ptopc="1|camp"]'); await W(500)
        await tab('live'); await W(300)
        ok('Apagarlo en un partido NO activo no cambia los botones del activo', await cp.locator('#tChM1').count() == 1 and await E("__S().partidos[1].camp") is False)
        ok('Sin errores de JavaScript', not [e for e in ERRS if not e.startswith('DELIVER')], ERRS[:3])
        await b.close()
    print(f'\n{sum(RES)}/{len(RES)} pruebas OK')
asyncio.run(main())
