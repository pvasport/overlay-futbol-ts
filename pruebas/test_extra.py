import asyncio
src=open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src=src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])','    except Exception as e: ERRS.append("DELIVER "+str(e)[:200])')
ERRS=[]; exec(src)
from playwright.async_api import async_playwright
RAIZ_LOGOS = __import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)), '..', 'logos')
U='http://localhost:8766'; RES=[]
def ok(n,c,x=''):
    RES.append(c); print(('OK   ' if c else 'FALLA')+' '+n+(('  -> '+str(x)) if x else ''))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        A=await b.new_context(viewport={'width':1300,'height':2800}); await setup(A); await A.grant_permissions(['clipboard-read','clipboard-write'])
        B=await b.new_context(viewport={'width':1920,'height':1080}); await setup(B)
        ov=await B.new_page(); ov.on('pageerror',lambda e:ERRS.append('OV '+str(e)))
        await ov.goto(U+'/overlay.html?sala=extra01&preview')
        cp=await A.new_page(); cp.on('pageerror',lambda e:ERRS.append('CP '+str(e)))
        await cp.goto(U+'/control.html?nolock&sala=extra01'); await cp.wait_for_timeout(2500)
        w=lambda ms=500: ov.wait_for_timeout(ms)
        # botón marcador
        await cp.click('#tBug', click_count=2); await w(800); ok('Ocultar marcador', not await ov.is_visible('#bug'))
        await cp.click('#tBug', click_count=2); await w(1000); ok('Mostrar marcador', await ov.is_visible('#bug'))
        # atajo barra espaciadora y ±1 s
        await cp.click('h1'); await cp.keyboard.press('Space'); await w(1300)
        ok('Barra espaciadora inicia', 'on' in await ov.get_attribute('#led','class'))
        await cp.keyboard.press('Space'); await w(300)
        ok('Barra espaciadora pausa', 'on' not in await ov.get_attribute('#led','class'))
        t0=await ov.inner_text('#clock'); await cp.click('[data-adj="1"]'); await w(300)
        ok('+1 s', await ov.inner_text('#clock')!=t0, f'{t0} -> {await ov.inner_text("#clock")}')
        await cp.click('[data-adj="-1"]'); await w(300); ok('−1 s', await ov.inner_text('#clock')==t0)
        await cp.click('#resetClk'); await cp.click('#resetClk'); await w(300); ok('Reiniciar cronómetro', await ov.inner_text('#clock')=='00:00')
        await cp.fill('#setTime','abc'); await cp.click('#setBtn'); ok('Tiempo inválido no rompe', await ov.inner_text('#clock')=='00:00')
        for per in ['ET','FINAL','1T']:
            await cp.click(f'[data-per="{per}"]'); await w(250)
        ok('Botones de periodo', await ov.inner_text('#bug small')=='1T')
        await cp.fill('#period','PEN'); await w(600); ok('Periodo escrito a mano', await ov.inner_text('#bug small')=='PEN')
        await cp.fill('#addIn','7'); await cp.click('#addBtn'); await w(400); ok('Tiempo agregado manual', await ov.inner_text('#added')=='+7')
        # textos
        await cp.fill('[data-f="subtitle"]','COPA DE PRUEBA'); await cp.fill('[data-f="introTitle"]','GRAN FINAL'); await cp.fill('[data-f="introSub"]','ADULTOS')
        await cp.fill('[data-f="resultTitle"]','FIN DEL PARTIDO'); await cp.fill('[data-f="halfTitle"]','DESCANSO'); await cp.fill('[data-f="team2.name"]','LOS PLACERES'); await w(900)
        ok('Texto franja marcador', await ov.inner_text('#bug .sub')=='COPA DE PRUEBA')
        await cp.click('#tIntro', click_count=2); await w(1300)
        ok('Textos presentación', 'GRAN FINAL' in await ov.inner_text('#intro') and 'ADULTOS' in await ov.inner_text('#intro') and 'LOS PLACERES' in await ov.inner_text('#intro'))
        await cp.click('#tIntro', click_count=2); await cp.click('#tHalf', click_count=2); await w(1200); ok('Título entretiempo editable', await ov.inner_text('#resHead')=='DESCANSO')
        await cp.click('#tResult', click_count=2); await w(600); ok('Título resultado editable', await ov.inner_text('#resHead')=='FIN DEL PARTIDO')
        await cp.click('#tResult', click_count=2); await w(600)
        # colores principal y oscuro
        for k,v in [('main','#123456'),('dark','#010203')]:
            await cp.eval_on_selector(f'[data-c="{k}"]',f'e=>{{e.value="{v}";e.dispatchEvent(new Event("input"))}}')
        await w(700)
        ok('Colores principal y oscuro', (await ov.evaluate('getComputedStyle(document.documentElement).getPropertyValue("--main").trim()'))=='#123456' and (await ov.evaluate('getComputedStyle(document.documentElement).getPropertyValue("--dark").trim()'))=='#010203')
        # logos propios: se suben solo en Biblioteca (sin atajos en Equipos ni Textos) y se eligen
        ok('Sin atajos de subida fuera de Biblioteca', await cp.locator('[data-up], .imgf input[type=file]').count() == 0)
        await cp.set_input_files('#bibLogoUp', RAIZ_LOGOS + '/arfa.png'); await w(1200)   # (vista con todas las pestañas)
        await cp.select_option('[data-eqsel="1"]', await cp.eval_on_selector('[data-eqsel="1"]', "e=>[...e.options].map(o=>o.value).filter(v=>v.startsWith('eq')&&!v.startsWith('eq/')).pop()")); await w(1200)
        s1=await ov.get_attribute('#bug .team:nth-child(2) img','src'); ok('Logo de equipo desde la Biblioteca', (s1 or '').startswith('data:image/'))
        await cp.click('#lgGal .lg:last-child'); await w(1200)
        s2=await ov.get_attribute('#bug .league img','src'); ok('Logo de torneo de la lista global', (s2 or '').startswith('logos/'), s2)
        ok('El equipo de Mis equipos queda con su nombre fijo (sin casilla para escribirlo)', await cp.locator('[data-eqfijo="1"]').count()==1 and await cp.locator('[data-f="team1.name"]').count()==0)
        # biblioteca: cargar
        await cp.fill('#ro2','7 JUAN PRUEBA'); await cp.press('#ro2','Tab'); await cp.click('[data-lsave="2"]'); await cp.wait_for_timeout(400)
        await cp.fill('#ro1',''); await cp.press('#ro1','Tab'); await cp.select_option('[data-llib="1"]','LOS PLACERES'); await cp.click('[data-lload="1"]'); await cp.wait_for_timeout(400)
        ok('Biblioteca: cargar lista en otro equipo', (await cp.input_value('#ro1'))=='7 JUAN PRUEBA')
        # goles manuales
        await cp.click('[data-gadd="2"]'); await cp.wait_for_timeout(300)
        await cp.fill('#gList2 .gr:last-child input:first-child','90+2'); await cp.fill('#gList2 .gr:last-child input:nth-child(2)','juan prueba'); await cp.press('#gList2 .gr:last-child input:nth-child(2)','Tab')
        await cp.click('#tResult', click_count=2); await w(1200)
        ok('Gol agregado a mano', "90+2'JUAN PRUEBA" in (await ov.inner_text('#gl2')), await ov.inner_text('#gl2'))
        await cp.click('#gList2 .gr:last-child button'); await w(500); ok('Borrar gol', 'JUAN' not in await ov.inner_text('#gl2'))
        await cp.click('#tResult', click_count=2); await w(500)
        # 0-0 en una sola línea (entretiempo y resultado)
        await cp.click('#resetAll'); await cp.click('#resetAll'); await w(600)
        for btn in ('#tHalf', '#tResult'):
            await cp.click(btn, click_count=2); await w(1300)
            h = await ov.eval_on_selector('#result .sc', 'e=>e.getBoundingClientRect().height')
            ok('0-0 en una línea ' + btn, h < 150 and (await ov.inner_text('#result .sc')).replace(' ','') == '0-0', h)
        await cp.click('#tResult', click_count=2); await w(500)
        # respaldo: descargar
        await cp.click('[data-goal="1"]'); await cp.fill('[data-f="stadium"]','ESTADIO RESPALDO'); await cp.fill('#ro1','9 JUGADOR RESPALDO'); await cp.press('#ro1','Tab')
        await cp.click('[data-lsave="1"]'); await cp.wait_for_timeout(500)
        async with cp.expect_download() as dl:
            await cp.click('#bkDown')
        d = await dl.value; path = '/tmp/ov/respaldo_test.json'; await d.save_as(path)
        import json; bk = json.load(open(path))
        ok('Descargar respaldo', bk.get('app')=='overlay-futbol' and bk['state']['team1']['score']==1 and bk['state']['stadium']=='ESTADIO RESPALDO' and 'ANFA QUILLOTA' in bk['rosters'], d.suggested_filename)
        # cambiar todo y restaurar
        await cp.click('#resetAll'); await cp.click('#resetAll'); await w(600)
        ok('Estado reiniciado antes de restaurar', await ov.inner_text('#s1')=='0')
        await cp.set_input_files('#bkFile', path); await cp.wait_for_timeout(500)
        ok('Respaldo leído y resumen visible', 'ANFA QUILLOTA 1 - 0' in await cp.inner_text('#bkInfo'), await cp.inner_text('#bkInfo'))
        await cp.click('#bkRestore'); await cp.click('#bkRestore'); await w(900)
        ok('Restaurar respaldo: marcador', await ov.inner_text('#s1')=='1')
        ok('Restaurar respaldo: estadio y formación', (await cp.input_value('[data-f="stadium"]'))=='ESTADIO RESPALDO' and (await cp.input_value('#ro1'))=='9 JUGADOR RESPALDO')
        await cp.set_input_files('#bkFile', RAIZ_LOGOS + '/arfa.png'); await cp.wait_for_timeout(500)
        ok('Archivo inválido rechazado', await cp.is_disabled('#bkRestore'))
        # recuperación automática: misma sala, servidor sin datos (se borran los retenidos)
        import re
        rm=[k for k in list(retained.keys()) if '/extra01/' in k]
        for k in rm: del retained[k]
        cp3=await A.new_page(); cp3.on('pageerror',lambda e:ERRS.append('CP3 '+str(e)))
        await cp3.goto(U+'/control.html?nolock&sala=extra01'); await cp3.wait_for_timeout(3500)
        ok('Recuperación automática desde el navegador', (await cp3.inner_text('#s1'))=='1' and (await cp3.input_value('[data-f="stadium"]'))=='ESTADIO RESPALDO')
        await cp3.close()
        # copiar link
        await cp.click('[data-copy="lnkOverlay"]'); await cp.wait_for_timeout(300)
        clip=await cp.evaluate('navigator.clipboard.readText()'); ok('Copiar link del overlay', 'overlay.html?sala=extra01' in clip, clip)
        # sala nueva
        await cp.click('#newRoom'); await cp.click('#newRoom'); await cp.wait_for_timeout(2500)
        room=await cp.inner_text('#roomCode'); ok('Crear sala nueva', room and room!='extra01' and ('sala='+room) in cp.url, room)
        # overlay sin sala
        ov3=await B.new_page(); await ov3.goto(U+'/overlay.html'); await ov3.wait_for_timeout(500)
        ok('Overlay sin código muestra aviso', await ov3.is_visible('#nosala'))
        # celular
        M=await b.new_context(viewport={'width':390,'height':844}); await setup(M)
        ph=await M.new_page(); ph.on('pageerror',lambda e:ERRS.append('PH '+str(e)))
        await ph.goto(U+'/control.html?nolock&sala=extra01'); await ph.wait_for_timeout(2500)
        wide=await ph.evaluate('document.documentElement.scrollWidth'); ok('Panel en celular sin desbordar', wide<=392, wide)
        await ph.screenshot(path='/tmp/ov/x_phone.png')
        ok('Sin errores de JavaScript', not ERRS, ERRS[:3])
        await b.close()
    print(f'\n{sum(RES)}/{len(RES)} pruebas OK')
asyncio.run(main())
