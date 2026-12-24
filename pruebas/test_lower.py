"""Overlay inferior "Lower": 6 diseños en un solo gráfico, datos por partido heredados (Presentación, equipos, color del
escudo) con ↺ para volver a heredar, botón con previo y aire, se oculta durante la tanda, partido no activo y salas antiguas."""
import asyncio
src=open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src=src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])','    except Exception as e: ERRS.append("DELIVER "+str(e)[:200])')
ERRS=[]; exec(src)
from playwright.async_api import async_playwright
U='http://localhost:8766'; RES=[]
def ok(n,c,x=''):
    c=bool(c); RES.append(c); print(('OK   ' if c else 'FALLA')+' '+n+(('  -> '+str(x)[:200]) if x and not c else ''))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        A=await b.new_context(viewport={'width':1400,'height':2600}); await setup(A)
        B=await b.new_context(viewport={'width':1920,'height':1080}); await setup(B)
        # sala antigua: estado sin "lower" ni show.lower
        old={'sentAt':1,'from':'x','state':{'team1':{'name':'VIEJO 1'},'team2':{'name':'VIEJO 2'},'introTitle':'TORNEO ANTIGUO','introSub':'SUB 15','show':{'bug':True,'intro':False}}}
        for u in ('wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://test.mosquitto.org:8081/mqtt'): retained[u+'|overlayfutbol/v1/lw10/state']=__import__('json').dumps(old)
        ov=await B.new_page(); ov.on('pageerror',lambda e:ERRS.append('OV '+str(e))); await ov.goto(U+'/overlay.html?sala=lw10&preview&debug')
        cp=await A.new_page(); cp.on('pageerror',lambda e:ERRS.append('CP '+str(e))); await cp.goto(U+'/control.html?sala=lw10&nolock&debug'); await cp.wait_for_timeout(3000)
        E=cp.evaluate; W=cp.wait_for_timeout
        ok('Sala antigua: conserva sus datos y toma el Lower por omisión (diseño 1, todo heredado, oculto)',
           await E("__S().team1.name")=='VIEJO 1' and await E("JSON.stringify(__S().lower)")=='{"d":1}' and await E("__S().show.lower")==False)
        ok('Botón Lower en Mostrar en pantalla', await cp.locator('#tLower').count()==1)
        # ---- diseño y herencia ----
        ok('6 diseños con miniatura', await cp.locator('#lwDis [data-lwd] img').count()==6)
        await cp.click('[data-lwd="4"]'); await W(800)
        ok('Elegir diseño: queda en el partido y el overlay lo usa', await E("__S().lower.d")==4 and await ov.get_attribute('#lower','data-d')=='4')
        ok('Campeonato y división heredados de la Presentación; nombres de los equipos', [await ov.text_content(x) for x in ('#lwCamp','#lwDiv','#lwN1','#lwN2')]==['TORNEO ANTIGUO','SUB 15','VIEJO 1','VIEJO 2'])
        await cp.fill('[data-f="introTitle"]','COPA DE VERANO'); await W(800)
        ok('…y siguen a la Presentación mientras son heredados', await ov.text_content('#lwCamp')=='COPA DE VERANO' and await cp.input_value('[data-lw="camp"]')=='COPA DE VERANO')
        await cp.fill('[data-lw="camp"]','CAMPEONATO 2026'); await cp.fill('[data-lw="n2"]','UNIÓN ACONCAGUA'); await W(800)
        ok('Cambiar solo para el partido: el overlay lo muestra y el campo dice "propio"', await ov.text_content('#lwCamp')=='CAMPEONATO 2026' and await ov.text_content('#lwN2')=='UNIÓN ACONCAGUA' and await cp.locator('[data-lwr="camp"]').count()==1)
        await cp.fill('[data-f="introTitle"]','OTRO TITULO'); await W(600)
        ok('…y ya no sigue a la Presentación', await ov.text_content('#lwCamp')=='CAMPEONATO 2026')
        await cp.click('[data-lwr="camp"]'); await W(800)
        ok('↺ vuelve a heredar', await ov.text_content('#lwCamp')=='OTRO TITULO' and await E("'camp' in __S().lower")==False and await cp.locator('[data-lwr="camp"]').count()==0)
        # ---- colores ----
        # variables globales ({llaves} de Recursos → Datos) en los textos del lower
        await cp.evaluate("S.bib = Object.assign({}, S.bib, {datos: Object.assign({}, (S.bib||{}).datos, {torneo:'FORESTAL', sede:'TRANQUE'})}); publish(true)")
        await cp.fill('[data-lw="camp"]','LIGA {torneo}'); await cp.fill('[data-lw="div"]','{sede} · SUB 15'); await cp.fill('[data-lw="n1"]','{sede} FC'); await W(900)
        ok('Lower: los textos leen las variables globales (campeonato, división y nombres)', [await ov.text_content(x) for x in ('#lwCamp','#lwDiv','#lwN1')]==['LIGA FORESTAL','TRANQUE · SUB 15','TRANQUE FC'], [await ov.text_content(x) for x in ('#lwCamp','#lwDiv','#lwN1')])
        await cp.evaluate("S.bib.datos.torneo='ASOCIACIÓN'; publish(true)"); await W(900)
        ok('…y siguen al dato cuando cambia', await ov.text_content('#lwCamp')=='LIGA ASOCIACIÓN')
        await cp.click('[data-lwr="camp"]'); await cp.click('[data-lwr="div"]'); await cp.click('[data-lwr="n1"]'); await W(600)
        c1=await ov.evaluate("getComputedStyle(document.getElementById('lower')).getPropertyValue('--c1').trim()")
        ok('Color de equipo automático desde el escudo', c1.startswith('#'), c1)
        await cp.evaluate("document.querySelector('[data-lw=\"c2\"]').value='#5b2a86'; document.querySelector('[data-lw=\"c2\"]').dispatchEvent(new Event('input',{bubbles:true}))"); await W(800)
        ok('Color elegido para el partido', (await ov.evaluate("getComputedStyle(document.getElementById('lower')).getPropertyValue('--c2').trim()")).lower()=='#5b2a86')
        ok('Diseños con la paleta del partido', await ov.evaluate("getComputedStyle(document.querySelector('#lower .cmp')).backgroundColor")!='rgba(0, 0, 0, 0)')
        # ---- botón: previo, aire, ocultar ----
        await cp.click('#tLower'); await W(800)
        ok('1er toque: solo Pre-visualización (OBS no lo muestra)', 'pv' in (await cp.get_attribute('#tLower','class')) and not await ov.is_visible('#lower') and await E("__S().show.lower")==False)
        await cp.click('#tLower'); await W(1200)
        ok('2º toque: al aire, con animación de entrada', await ov.is_visible('#lower') and 'in' in (await ov.get_attribute('#lower','class')).split())
        for d in range(1,7):
            await cp.click(f'[data-lwd="{d}"]'); await W(500)
            ok(f'Diseño {d} al aire sin desbordes', await ov.get_attribute('#lower','data-d')==str(d) and await ov.evaluate("[...document.querySelectorAll('#lower .nm')].every(e=>e.scrollWidth<=e.clientWidth+1)"))
        # ---- tanda: se oculta mientras sale ----
        await cp.click('#tdPw'); await W(2500)
        ok('Se oculta solo mientras sale una tanda', not await ov.is_visible('#lower'))
        await cp.click('#tdPw'); await W(2500)
        ok('…y vuelve al terminar', await ov.is_visible('#lower'))
        await cp.click('#tLower'); await W(1200)
        ok('Ocultar con un toque', not await ov.is_visible('#lower') and await E("__S().show.lower")==False)
        # ---- partido no activo ----
        await cp.click('#ptNuevo'); await W(800)
        await cp.click('[data-lwd="2"]'); await W(600)
        ok('Partido no activo: su Lower es propio y no cambia el del activo', await E("__S().lower.d")==6 and await E("__S().partidos[1].datos.lower.d")==2)
        print('ERRS',ERRS[:3]); ok('Sin errores de página', not ERRS, ERRS[:3])
        await b.close()
    print(f'\nRESUMEN lower: ok={sum(RES)} falla={len(RES)-sum(RES)}')
asyncio.run(main())
