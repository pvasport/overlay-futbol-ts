"""Partidos (Pre-partido): varios partidos, uno activo; cada uno guarda sus datos en vivo; minutos por tiempo,
Extra Tiempo y Penales por partido; reloj congelado al final del tiempo con descuento automático (+mm:ss)."""
import asyncio
src=open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src=src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])','    except Exception as e: ERRS.append("DELIVER "+str(e)[:200])')
ERRS=[]; exec(src)
from playwright.async_api import async_playwright
U='http://localhost:8766'; RES=[]
def ok(n,c,x=''):
    RES.append(c); print(('OK   ' if c else 'FALLA')+' '+n+(('  -> '+str(x)) if x else ''))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        A=await b.new_context(viewport={'width':1300,'height':2800}); await setup(A)
        B=await b.new_context(viewport={'width':1920,'height':1080}); await setup(B)
        ov=await B.new_page(); ov.on('pageerror',lambda e:ERRS.append('OV '+str(e))); await ov.goto(U+'/overlay.html?sala=pt01&preview')
        cp=await A.new_page(); cp.on('pageerror',lambda e:ERRS.append('CP '+str(e))); await cp.goto(U+'/control.html?sala=pt01&nolock&debug'); await cp.wait_for_timeout(2500)
        W=cp.wait_for_timeout; tab=lambda t: cp.click(f'.tabs [data-tab="{t}"]')
        E=cp.evaluate

        # ---- sala existente: queda como partido 1 (Penales sí, Extra Tiempo no) ----
        await tab('pre'); await W(300)
        ok('Pre-partido: "Partidos" es la primera sección', await E("document.querySelector('[data-panel=\"pre\"] section[data-sec]').dataset.sec") == 'partidos')
        ok('Sala existente: un partido, activo, con Penales y sin Extra Tiempo', await E("[__S().partidos.length, __S().partidoActivo===__S().partidos[0].id, __S().partidos[0].pen, __S().partidos[0].et, __S().partidos[0].min]") == [1, True, True, False, 45] and await cp.locator('[data-partido].activo').count() == 1)
        n1 = await E("__S().team1.name")
        await tab('live'); await W(200); await cp.click('[data-goal="1"]'); await W(300)
        await cp.fill('#setTime', '12:34'); await cp.click('#setBtn'); await W(500)
        ok('Partido 1: gol y reloj', await E("[__S().team1.score, __S().clock.baseMs]") == [1, 754000])

        # ---- partido nuevo ----
        await tab('pre'); await W(200); await cp.click('#ptNuevo'); await W(500)
        ok('Nuevo partido: aparece, sin activar, con nombres en blanco y marcador en cero', await cp.locator('[data-partido]').count() == 2 and await E("[__S().partidos.length, __S().partidos[1].datos.team1.name, __S().partidos[1].datos.team1.score, __S().team1.score]") == [2, '', 0, 1])
        await cp.fill('[data-partido="1"] [data-f="team1.name"]', 'Everton'); await cp.fill('[data-partido="1"] [data-f="team2.name"]', 'Wanderers'); await W(800)
        ok('Editar el partido inactivo no toca el activo', await E("[__S().partidos[1].datos.team1.name, __S().partidos[1].datos.team2.name, __S().team1.name]") == ['Everton', 'Wanderers', n1])
        await cp.select_option('[data-ptmin="1"]', '20'); await cp.check('[data-ptet="1"]'); await W(300)
        await cp.click('[data-ptetmin="1|10"]'); await cp.uncheck('[data-ptpen="1"]'); await W(500)
        ok('Ajustes por partido: 20 min por tiempo, Extra Tiempo 10 min, sin Penales', await E("(()=>{const p=__S().partidos[1];return [p.min,p.et,p.etMin,p.pen]})()") == [20, True, 10, False])
        ok('Minutos por tiempo: 10 a 45 de 5 en 5', await cp.eval_on_selector_all('[data-ptmin="1"] option', 'o=>o.map(x=>+x.value)') == [10, 15, 20, 25, 30, 35, 40, 45])
        await cp.fill('[data-ptetman="1"]', '13'); await cp.press('[data-ptetman="1"]', 'Enter'); await W(400)
        ok('Extra Tiempo: duración manual', await E("__S().partidos[1].etMin") == 13)
        await cp.click('[data-ptetmin="1|10"]'); await W(300)

        # ---- activar el partido 2 ----
        await cp.click('[data-ptactivar="1"]'); await W(1500)
        ok('Activar: el partido 2 pasa a ser el del panel y OBS', await E("[__S().team1.name, __S().team1.score, __S().clock.baseMs, __S().partidoActivo===__S().partidos[1].id]") == ['Everton', 0, 0, True] and 'Everton' in await ov.eval_on_selector_all('[data-t="team1.name"]', 'es=>es.map(e=>e.textContent)'))
        ok('El partido 1 guarda su marcador y su reloj', await E("[__S().partidos[0].datos.team1.score, __S().partidos[0].datos.clock.baseMs]") == [1, 754000])
        ok('Sin Penales: la sección y el botón se ocultan', await cp.locator('section[data-sec="penales"]').count() == 0 and not await cp.is_visible('#tPens'))
        await tab('live'); await W(200)
        per = await cp.eval_on_selector_all('[data-per]', 'b=>b.map(x=>x.dataset.per)')
        ok('Períodos: con Extra Tiempo 1 y 2, sin Penales', per == ['1T', 'ET', '2T', 'TE1', 'TE2', 'FINAL'], per)

        # ---- reloj congelado + descuento automático ----
        await cp.click('[data-per="1T"]'); await W(200)
        await cp.fill('#setTime', '21:15'); await cp.click('#setBtn'); await W(1200)
        ok('Pasado el tiempo (20 min): el reloj queda congelado en 20:00', await ov.inner_text('#clock') == '20:00' and '20:00' in await cp.inner_text('#clk'), await ov.inner_text('#clock'))
        ad = await ov.inner_text('#added')
        ok('Descuento automático en OBS: +01:15', ad.strip() == '+01:15' and await ov.is_visible('#added'), ad)
        ok('Descuento automático en el panel', '+01:15' in await cp.inner_text('#clkDesc'))
        await cp.click('[data-goal="1"]'); await W(400)
        ok('Gol en el descuento: minuto "20+2"', await E("__S().team1.goals.at(-1).min") == '20+2', await E("__S().team1.goals.at(-1).min"))
        await cp.click('[data-add="3"]'); await W(1000)
        ad = await ov.inner_text('#added')
        ok('Descuento manual (+3) reemplaza al automático', '3' in ad and '01:15' not in ad and await cp.locator('#clkDesc').count() == 0, ad)
        await cp.click('#addOff'); await W(1000)
        ok('Quitar el manual vuelve al automático', (await ov.inner_text('#added')).strip() == '+01:15')

        # ---- inicio de cada período ----
        await cp.click('[data-per="ET"]'); await W(300)
        ok('Entretiempo: reloj pausado en el final del 1er tiempo', await E("[__S().clock.running, __S().clock.baseMs, __S().added]") == [False, 1200000, 0])
        await cp.click('[data-per="2T"]'); await W(300)
        ok('2º tiempo: parte en 20:00', await E("[__S().period, __S().clock.baseMs]") == ['2T', 1200000])
        await cp.click('[data-per="TE1"]'); await W(300)
        ok('Extra Tiempo 1: parte en 40:00', await E("__S().clock.baseMs") == 2400000)
        await cp.fill('#setTime', '51:30'); await cp.click('#setBtn'); await W(1200)
        ok('Extra Tiempo 1 (10 min): congela en 50:00 con descuento +01:30', await ov.inner_text('#clock') == '50:00' and (await ov.inner_text('#added')).strip() == '+01:30')
        await cp.click('[data-per="TE2"]'); await W(300)
        ok('Extra Tiempo 2: parte en 50:00', await E("__S().clock.baseMs") == 3000000)

        # ---- volver al partido 1 ----
        await tab('pre'); await W(200); await cp.click('[data-ptactivar="0"]'); await W(1500)
        ok('Volver al partido 1: recupera marcador, reloj y 45 min', await E("[__S().team1.name, __S().team1.score, __S().clock.baseMs, __S().period]") == [n1, 1, 754000, '1T'] and await ov.inner_text('#clock') == '12:34')
        ok('El partido 2 guarda su gol del descuento y su período', await E("[__S().partidos[1].datos.team1.score, __S().partidos[1].datos.period]") == [1, 'TE2'])
        ok('Con Penales otra vez: la sección vuelve', await cp.locator('section[data-sec="penales"]').count() == 1)
        await tab('live'); await W(200)
        ok('Períodos del partido 1: sin Extra Tiempo, con Penales', await cp.eval_on_selector_all('[data-per]', 'b=>b.map(x=>x.dataset.per)') == ['1T', 'ET', '2T', 'PEN', 'FINAL'])

        # ---- candado: con el partido en curso no se cambia de partido ----
        await cp.click('#lockBtn'); await W(600)
        await E("document.querySelector('[data-ptactivar=\"1\"]').click()"); await W(600)
        ok('Partido en curso (candado): no deja cambiar de partido', await E("__S().partidoActivo===__S().partidos[0].id && __S().lock.on"))
        await cp.click('#lockBtn'); await W(300); await cp.click('#dlgSi'); await W(500)
        ok('Sin candado: el reloj sigue igual (cambiar de partido no lo tocó)', await E("[__S().lock.on, __S().clock.baseMs]") == [False, 754000])

        # ---- duplicar y borrar ----
        await tab('pre'); await W(200); await cp.click('[data-ptdup="1"]'); await W(500)
        ok('Duplicar: copia equipos y ajustes, con marcador en cero', await E("(()=>{const p=__S().partidos[2];return [p.datos.team1.name,p.datos.team1.score,p.min,p.et,p.pen]})()") == ['Everton', 0, 20, True, False])
        ok('El partido activo no se puede borrar', await cp.locator('[data-partido].activo [data-ptdel]').count() == 0)
        await cp.click('[data-ptdel="2"]'); await W(300)
        if await cp.locator('#dlgSi').count(): await cp.click('#dlgSi')
        else: await cp.click('[data-ptdel="2"]')
        await W(600)
        ok('Borrar un partido inactivo', await E("__S().partidos.length") == 2)

        # ---- se guarda en la sala ----
        cp2 = await A.new_page(); cp2.on('pageerror', lambda e: ERRS.append('CP2 ' + str(e)))
        await cp2.goto(U + '/control.html?sala=pt01&nolock&debug'); await cp2.wait_for_timeout(2500)
        ok('Otro panel en la misma sala ve los mismos partidos', await cp2.evaluate("[__S().partidos.length, __S().partidos[1].datos.team1.name, __S().team1.score]") == [2, 'Everton', 1])
        await cp2.close()
        ok('Logos: la biblioteca ya no tiene botones Local / Visita / Torneo', await cp.locator('[data-bibuse]').count() == 0)
        ok('Sin errores de JavaScript', not ERRS, ERRS[:3])
        await b.close()
    print(f'\n{sum(RES)}/{len(RES)} pruebas OK')
asyncio.run(main())
