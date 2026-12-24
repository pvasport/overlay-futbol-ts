import asyncio
src=open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src=src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])','    except Exception as e: ERRS.append("DELIVER "+str(e)[:200])')
ERRS=[]; exec(src)
from playwright.async_api import async_playwright
import os
U=os.environ.get('TU','http://localhost:8766'); RES=[]
def ok(n,c,x=''):
    c=bool(c); RES.append(c); print(('OK   ' if c else 'FALLA')+' '+n+(('  -> '+str(x)[:200]) if x and not c else ''))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        A=await b.new_context(viewport={'width':1400,'height':2400}); await setup(A)
        B=await b.new_context(viewport={'width':1920,'height':1080}); await setup(B)
        ov=await B.new_page(); ov.on('pageerror',lambda e:ERRS.append('OV '+str(e))); await ov.goto(U+'/overlay.html?sala=lab50')
        cp=await A.new_page(); cp.on('pageerror',lambda e:ERRS.append('CP '+str(e))); await cp.goto(U+'/control.html?sala=lab50'); await cp.wait_for_timeout(3000)
        sy=lambda: cp.evaluate("(document.getElementById('syncSt')||{}).textContent||''")
        for _ in range(40):   # (con la máquina cargada puede tardar un poco más que los 3 s de espera)
            if '✓ Guardado' in await sy(): break
            await cp.wait_for_timeout(200)
        ok('Indicador "✓ Guardado" al estar todo enviado', '✓ Guardado' in await sy(), await sy())
        # A · refrescar justo después de escribir
        await cp.fill('[data-f="team1.name"]','QUILLOTA RÁPIDO'); await cp.reload(); await cp.wait_for_timeout(2500)
        ok('Refrescar justo después de escribir un nombre: no se pierde', await cp.input_value('[data-f="team1.name"]')=='QUILLOTA RÁPIDO')
        ok('…y llega a OBS', 'QUILLOTA RÁPIDO' in (await ov.text_content('#tb-1 .tm b') or ''), await ov.text_content('#tb-1 .tm b'))
        await cp.click('#tdk [data-tds="ed"]'); await cp.select_option('#tdSel','3'); await cp.fill('#tdFields [data-tdp="brand"]','PIZZERÍA NAPOLI'); await cp.reload(); await cp.wait_for_timeout(2500)
        ok('Refrescar justo después de editar la tanda: no se pierde', await cp.evaluate("[...document.querySelectorAll('#tdSel option')].length")==9 and 'PIZZERÍA NAPOLI' in (await ov.text_content('#tb-3 .brand') or ''), await ov.text_content('#tb-3 .brand'))
        # B · sin internet y refresco (vuelve con conexión)
        await cp.evaluate('__mq_setOff(true)'); await cp.wait_for_timeout(300)
        ok('Sin internet: el indicador lo avisa', 'Sin conexión' in await sy(), await sy())
        await cp.click('[data-sc="1,1"]'); await cp.click('[data-sc="1,1"]'); await cp.fill('[data-f="team2.name"]','LOS PLACERES'); await cp.wait_for_timeout(400)
        await cp.click('.tabs [data-tab="tanda"]'); await cp.click('#tdk [data-tds="ed"]'); await cp.select_option('#tdSel','3'); await cp.fill('#tdFields [data-tdp="price"]','$7.777'); await cp.wait_for_timeout(600)
        ok('Sin internet: OBS no recibe todavía los cambios', await ov.inner_text('#s1')=='0')
        ok('Sin internet: indicador con cambios pendientes', 'se enviarán' in await sy(), await sy())
        await cp.reload(); await cp.wait_for_timeout(3000)
        ok('Tras refrescar: el panel conserva el marcador 2-0 (no lo pisa el servidor)', await cp.inner_text('#s1')=='2', await cp.inner_text('#s1'))
        ok('Tras refrescar: conserva el nombre editado sin conexión', await cp.input_value('[data-f="team2.name"]')=='LOS PLACERES')
        await ov.wait_for_timeout(800)
        ok('Al reconectar, OBS recibe todo lo pendiente (marcador, nombre, tanda)', await ov.inner_text('#s1')=='2' and 'LOS PLACERES' in await ov.text_content('#tb-1') and '$7.777' in await ov.text_content('#tb-3 .tag'), (await ov.inner_text('#s1'), await ov.text_content('#tb-3 .tag')))
        ok('Indicador vuelve a "✓ Guardado"', '✓ Guardado' in await sy(), await sy())
        # C · corte sin refrescar: se envía solo al volver
        await cp.evaluate('__mq_setOff(true)'); await cp.click('[data-sc="2,1"]'); await cp.wait_for_timeout(500)
        ok('Corte sin refrescar: OBS sigue con el dato anterior', await ov.inner_text('#s2')=='0')
        await cp.evaluate('__mq_setOff(false)'); await cp.wait_for_timeout(2500)   # (lo pendiente se reenvía 1,5 s después de reconectar, tras ver lo del servidor)
        ok('Al volver internet se envía solo', await ov.inner_text('#s2')=='1' and '✓ Guardado' in await sy(), await sy())
        # D · refrescar con internet todavía cortado
        await cp.evaluate('__mq_setOff(true)'); await cp.click('[data-sc="2,1"]'); await cp.fill('[data-f="subtitle"]','FINAL SUB 17 · ESTADIO'); await cp.wait_for_timeout(600)
        await cp.evaluate("localStorage.setItem('__mq_start_off','1')"); await cp.reload(); await cp.wait_for_timeout(2500)
        ok('Refrescar sin internet: el panel muestra los últimos cambios', await cp.inner_text('#s2')=='2' and await cp.input_value('[data-f="subtitle"]')=='FINAL SUB 17 · ESTADIO', (await cp.inner_text('#s2'),))
        ok('…y avisa que están guardados en este equipo', 'Sin conexión' in await sy(), await sy())
        await cp.evaluate("localStorage.removeItem('__mq_start_off')"); await cp.evaluate('__mq_setOff(false)'); await cp.wait_for_timeout(2500)
        ok('Al volver internet, OBS recibe lo pendiente', await ov.inner_text('#s2')=='2' and 'FINAL SUB 17' in await ov.inner_text('#bug .sub'), await ov.inner_text('#s2'))
        # E · cambios de otro equipo (sin pendientes aquí): gana el servidor
        C=await b.new_context(viewport={'width':400,'height':900}); await setup(C)
        ph=await C.new_page(); ph.on('pageerror',lambda e:ERRS.append('PH '+str(e))); await ph.goto(U+'/control.html?sala=lab50'); await ph.wait_for_timeout(2500)
        await ph.fill('[data-f="team1.name"]','QUILLOTA DESDE CELULAR'); await ph.wait_for_timeout(1200)
        await cp.reload(); await cp.wait_for_timeout(2500)
        ok('Un cambio hecho desde el celular no lo pisa la copia vieja del computador', await cp.input_value('[data-f="team1.name"]')=='QUILLOTA DESDE CELULAR')
        # F · logos sin internet
        await cp.evaluate('__mq_setOff(true)'); await cp.select_option('[data-eqsel="2"]','eq/forestal/olimpico'); await cp.wait_for_timeout(500)
        await cp.reload(); await cp.wait_for_timeout(2500)
        ok('Logo cambiado sin internet: se conserva y llega a OBS', (await ov.get_attribute('#bug .team img[data-l="team2"]','src') or '').endswith('olimpico.webp'), await ov.get_attribute('#bug .team img[data-l="team2"]','src'))
        ERRS[:]=[e for e in ERRS if not any(k in e for k in ('detached','closed','Execution context','__mq_deliver is not'))]
        ok('Sin errores', not ERRS, ERRS[:3])
        await b.close()
    print(f'\n{sum(RES)}/{len(RES)} pruebas OK')
asyncio.run(main())
