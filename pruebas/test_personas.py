"""Overlay "Personas": lista guardada (nombre, rol, red social, foto, presente), 6 diseños, mostrar u ocultar foto,
red social y nombre con rol, botón por persona con previo y aire, rotación de presentes (de a dos en Dúo), ocultar solo
con segundos, exclusivo con el Lower del partido, "Sacar todo", tanda y salas antiguas."""
import asyncio, json
src=open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src=src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])','    except Exception as e: ERRS.append("DELIVER "+str(e)[:200])')
ERRS=[]; exec(src)
from playwright.async_api import async_playwright
U='http://localhost:8766'; RES=[]
PNG='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg=='
def ok(n,c,x=''):
    c=bool(c); RES.append(c); print(('OK   ' if c else 'FALLA')+' '+n+(('  -> '+str(x)[:200]) if x and not c else ''))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        A=await b.new_context(viewport={'width':1400,'height':2600}); await setup(A)
        B=await b.new_context(viewport={'width':1920,'height':1080}); await setup(B)
        old={'sentAt':1,'from':'x','state':{'team1':{'name':'VIEJO 1'},'show':{'bug':True}}}
        for u in ('wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://test.mosquitto.org:8081/mqtt'): retained[u+'|overlayfutbol/v1/pe10/state']=json.dumps(old)
        ov=await B.new_page(); ov.on('pageerror',lambda e:ERRS.append('OV '+str(e))); await ov.goto(U+'/overlay.html?sala=pe10&preview&debug')
        cp=await A.new_page(); cp.on('pageerror',lambda e:ERRS.append('CP '+str(e))); await cp.goto(U+'/control.html?sala=pe10&nolock&debug'); await cp.wait_for_timeout(3000)
        E=cp.evaluate; W=cp.wait_for_timeout
        ok('Sala antigua: sin personas, overlay por omisión (diseño 1, todo visible, 8 s) y oculto',
           await E("__S().team1.name")=='VIEJO 1' and await E("__S().gente.length")==0 and await E("__S().per.d")==1 and await E("__S().show.per.length")==0)
        ok('Sección en Biblioteca con 6 diseños con miniatura', await cp.locator('#perDis [data-perd] img').count()==6)
        ok('Sin presentes: sin botones de personas', await cp.locator("button[data-pers]").count()==0 and await cp.locator('#tPerRot').count()==0)
        # ---- lista ----
        for n,r in (('Juan Pérez','Narrador'),('Ana Soto','Comentarista'),('Luis Rojas','Cancha')):
            await cp.click('#perAdd'); await W(300)
            await cp.locator('#bibPer [data-pen]').last.fill(n); await cp.locator('#bibPer [data-perr]').last.fill(r); await W(300)
        await cp.locator('#bibPer [data-pes]').first.fill('@juanperez'); await W(800)
        g=await E("__S().gente")
        ok('Agregar personas (nombre, rol, red social), presentes por omisión', [x['n'] for x in g]==['Juan Pérez','Ana Soto','Luis Rojas'] and g[0]['red']=='@juanperez' and all(x['on'] for x in g))
        ok('Botón por presente y Rotar presentes', await cp.locator('button[data-pers]').count()==3 and await cp.locator('#tPerRot').count()==1)
        a,bb,cc=[x['id'] for x in g]
        await cp.click(f'[data-peon="{cc}"]'); await W(500)
        ok('Quitar "Presente" saca su botón', await cp.locator('button[data-pers]').count()==2)
        await cp.set_input_files(f'[data-pefoto="{a}"]', files=[{'name':'f.png','mimeType':'image/png','buffer':__import__('base64').b64decode(PNG.split(',')[1])}]); await W(1200)
        ok('Foto: reducida en los logos de la sala', (await E(f"__L()['per:{a}'] || ''")).startswith('data:image/'))
        # ---- botón: previo, aire, ocultar ----
        await cp.select_option('#perSeg','0'); await W(400)
        await cp.click(f'button[data-pers="{a}"]'); await W(800)
        ok('1er toque: solo Pre-visualización', not await ov.is_visible('#per') and await E("__S().show.per.length")==0)
        await cp.click(f'button[data-pers="{a}"]'); await W(1200)
        ok('2º toque: al aire con su nombre, rol, red social y foto', await ov.is_visible('#per') and await ov.text_content('#per .pc .pn')=='Juan Pérez'
           and await ov.text_content('#per .pc .pr')=='Narrador' and await ov.text_content('#per .pc .ps')=='@juanperez' and await ov.is_visible('#per .pc .pf img'))
        for k,sel in (('foto','.pf'),('red','.ps'),('nr','.pn')):
            await cp.click(f'[data-perv="{k}"]'); await W(600)
            oculto=not await ov.is_visible('#per .pc '+sel)
            await cp.click(f'[data-perv="{k}"]'); await W(600)
            ok(f'Interruptor {k}: oculta y vuelve', oculto and await ov.is_visible('#per .pc '+sel))
        for d in range(1,7):
            await cp.click(f'[data-perd="{d}"]'); await W(500)
            ok(f'Diseño {d} al aire', await ov.get_attribute('#per','data-d')==str(d) and await ov.is_visible('#per .pc .pn'))
        await cp.click('[data-perd="1"]'); await W(400)
        # ---- exclusivo con el Lower ----
        await cp.click('#tLower'); await cp.click('#tLower'); await W(1200)
        ok('Mostrar el Lower oculta Personas', await E("__S().show.lower")==True and await E("__S().show.per.length")==0 and await ov.is_visible('#lower'))
        await cp.click(f'button[data-pers="{bb}"]'); await cp.click(f'button[data-pers="{bb}"]'); await W(1200)
        ok('…y mostrar una persona oculta el Lower', await E("__S().show.lower")==False and await ov.text_content('#per .pc .pn')=='Ana Soto')
        # ---- tanda ----
        await cp.click('#tdPw'); await W(2500)
        ok('Se oculta mientras sale una tanda', not await ov.is_visible('#per'))
        await cp.click('#tdPw'); await W(2500)
        ok('…y vuelve al terminar', await ov.is_visible('#per'))
        await cp.click(f'button[data-pers="{bb}"]'); await W(1200)
        ok('Ocultar con un toque', not await ov.is_visible('#per') and await E("__S().show.per.length")==0)
        # ---- rotación (Fijo: cada 8 s y queda la última) ----
        await cp.click('#tPerRot'); await cp.click('#tPerRot'); await W(1500)
        p1=await ov.text_content('#per .pc .pn'); await W(8000); p2=await ov.text_content('#per .pc .pn'); await W(8000)
        ok('Rotar presentes: uno tras otro y en Fijo queda el último', p1=='Juan Pérez' and p2=='Ana Soto' and await ov.is_visible('#per'), (p1,p2))
        await cp.click('[data-perd="4"]'); await W(1200)
        ok('Dúo: los dos presentes juntos', await ov.locator('#per .pc:not(.vacia)').count()==2)
        await cp.click('#tPerRot'); await W(1000)
        # ---- con segundos: se oculta sola ----
        await cp.select_option('#perSeg','5'); await cp.click('[data-perd="1"]'); await W(400)
        await cp.click(f'button[data-pers="{a}"]'); await cp.click(f'button[data-pers="{a}"]'); await W(2000)
        vis=await ov.is_visible('#per'); await W(5500)
        ok('Con 5 s: se oculta sola y el botón vuelve a gris', vis and not await ov.is_visible('#per') and await E("__S().show.per.length")==0)
        # ---- borrar ----
        await cp.click(f'button[data-pers="{a}"]'); await cp.click(f'button[data-pers="{a}"]'); await W(800)
        cp.once('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await cp.click(f'[data-pedel="{a}"]'); await W(300)
        if await cp.locator('.dlgbtns button').count(): await cp.locator('.dlgbtns button').last.click()
        await W(1000)
        ok('Borrar persona: sale de la lista, del aire y su foto de los logos', await E("__S().gente.length")==2 and await E(f"!('per:{a}' in __L())") and await E(f"!__S().show.per.includes('{a}')"))
        print('ERRS',ERRS[:3]); ok('Sin errores de página', not ERRS, ERRS[:3])
        await b.close()
    print(f'\nRESUMEN personas: ok={sum(RES)} falla={len(RES)-sum(RES)}')
asyncio.run(main())
