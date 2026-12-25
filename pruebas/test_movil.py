"""Teléfono y iPad: cabecera en tres líneas (DÍA/NOCHE | Partido; OBS y círculos F/P por servidor), reloj de la
Consola en una fila fija, periodos 1T · 2T · Final y tiempo agregado con selector deslizante. El computador no cambia."""
import asyncio, os
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src=src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])','    except Exception as e: ERRS.append("DELIVER "+str(e)[:200])')
ERRS=[]; exec(src)
from playwright.async_api import async_playwright
U='http://localhost:8766'; RES=[]
def ok(n,c,x=''):
    c=bool(c); RES.append(c); print(('OK   ' if c else 'FALLA')+' '+n+(('  -> '+str(x)[:200]) if x and not c else ''), flush=True)
INI="try{if(!sessionStorage.getItem('i')){sessionStorage.setItem('i',1);localStorage.setItem('pva2_diseno',JSON.stringify({d:'consola'}));localStorage.setItem('pva2_ui_v1',JSON.stringify({tab:'live',secs:{}}))}}catch(e){}"
VIS="s=>{const e=document.querySelector(s);return !!e&&e.getClientRects().length>0&&getComputedStyle(e).display!=='none'}"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        for w,h in [(390,844),(440,956),(820,1180),(1024,1366)]:
            A=await b.new_context(viewport={'width':w,'height':h}, is_mobile=True, has_touch=True); await setup(A); await A.add_init_script(INI)
            cp=await A.new_page(); cp.on('pageerror',lambda e:ERRS.append('CP '+str(e)))
            await cp.goto(U+f'/control.html?nolock&sala=mv{w}&red=ambos&debug'); await cp.wait_for_timeout(3000)
            E=cp.evaluate; W=cp.wait_for_timeout
            filas=await E("[...document.querySelectorAll('header > *')].map(e=>Math.round(e.getBoundingClientRect().height))")
            ok(f'{w}px: cabecera en tres líneas compactas', len(filas)==3 and max(filas)<=30, filas)
            ok(f'{w}px: botón NOCHE, candado "Partido", sin texto largo', await cp.inner_text('#temaBtn')=='NOCHE' and (await cp.inner_text('#lockBtn')).strip()=='🔓 Partido', [await cp.inner_text('#temaBtn'), await cp.inner_text('#lockBtn')])
            ok(f'{w}px: OBS sin borde ni puntos; el estado "Conectado" lo dan los círculos', await E("getComputedStyle(document.getElementById('obsSt')).borderTopWidth")=='0px' and '●' not in await cp.inner_text('#obsSt') and not await E(VIS,'#status'))
            letras=await E("[...document.querySelectorAll('.cab-srv b')].map(b=>b.textContent+(b.classList.contains('ok')?'+':'-'))")
            ok(f'{w}px: círculos P (privado) y F (públicos), verde conectado / rojo sin conexión', letras and letras[0][0]=='P' and all(x[0]=='F' for x in letras[1:]) and all(x.endswith('+') for x in letras[1:]), letras)
            fila=await E("[...document.querySelector('.dz-abajo').children].map(e=>Math.round(e.getBoundingClientRect().top))")
            ok(f'{w}px: Iniciar reloj, ±1 min y Reiniciar en la misma fila', len(fila)==4 and len(set(fila))==1, fila)
            per=await E("[...document.querySelectorAll('.dz-per-c button')].filter(e=>e.getClientRects().length).map(e=>e.textContent)")
            ok(f'{w}px: periodos solo 1T · 2T · Final', per==['1T','2T','Final'], per)
            if w==440:
                await cp.click('#temaBtn'); await W(200)
                ok('Toca NOCHE: pasa a modo día y dice DÍA', await cp.inner_text('#temaBtn')=='DÍA' and await E("document.documentElement.dataset.tema")=='dia')
                await cp.click('#temaBtn'); await W(200)
                await E("__mq_setOff(true)"); await W(1500)
                ok('Servidores caídos: los círculos F se ponen rojos', await E("[...document.querySelectorAll('.cab-srv b')].every(b=>!b.classList.contains('ok'))"))
                await E("__mq_setOff(false)"); await W(2500)
                ok('Vuelven: verdes otra vez', await E("[...document.querySelectorAll('.cab-srv b')].filter(b=>b.textContent==='F').every(b=>b.classList.contains('ok'))"))
                # tiempo agregado: deslizar y soltar confirma; muestra un solo número a la vez
                caja='.dz-agr-caja'; await cp.locator(caja).scroll_into_view_if_needed()
                ok('Agregado: un solo número visible en el cuadro', await E("(()=>{const c=document.querySelector('.dz-agr-caja').getBoundingClientRect();return [...document.querySelectorAll('.dz-agr-caja span')].filter(s=>{const r=s.getBoundingClientRect();return r.left>=c.left-1&&r.right<=c.right+1}).length})()")==1)
                await E("(()=>{const c=document.querySelector('.dz-agr-caja');c.dispatchEvent(new TouchEvent('touchstart',{bubbles:true}));c.scrollLeft=c.clientWidth*3})()"); await W(700)
                ok('Mientras el dedo está encima no confirma', await E("__S().added")==0)
                await E("document.querySelector('.dz-agr-caja').dispatchEvent(new TouchEvent('touchend',{bubbles:true}))"); await W(900)
                ok('Al soltar y detenerse confirma +3', await E("__S().added")==3, await E("__S().added"))
                await cp.click('.dz-agr-f:last-of-type'); await cp.click('.dz-agr-f:last-of-type'); await W(1500)
                ok('Flecha › dos veces: +5', await E("__S().added")==5, await E("__S().added"))
                await E("(()=>{const c=document.querySelector('.dz-agr-caja');c.scrollLeft=0})()"); await W(1100)
                ok('Deslizar al 0: quita el tiempo agregado', await E("__S().added")==0, await E("__S().added"))
                await E("(()=>{__S().added=7;commit()})()"); await W(800)
                ok('Cambio desde otro lugar: el cuadro se mueve al +7 sin volver a confirmar', await E("Math.round(document.querySelector('.dz-agr-caja').scrollLeft/document.querySelector('.dz-agr-caja').clientWidth)")==7 and await E("__S().added")==7)
                await cp.click('[data-dz="reloj"]'); await W(500)
                fr=await E("[...document.querySelector('.dz-abajo').children].map(e=>Math.round(e.getBoundingClientRect().top))"); lk=await cp.inner_text('#lockBtn'); ok('Reloj corriendo: Pausar y Reiniciar siguen en la fila', len(set(fr))==1 and await E('__S().clock.running'), fr)
                await cp.click('#lockBtn'); await W(400); lk=await cp.inner_text('#lockBtn')
                ok('Candado cerrado: "🔒 Partido" destacado', lk.strip()=='🔒 Partido' and await E("document.body.classList.contains('locked')"), lk)
            await A.close()
        # computador: igual que antes
        A=await b.new_context(viewport={'width':1400,'height':900}); await setup(A); await A.add_init_script(INI)
        cp=await A.new_page(); await cp.goto(U+'/control.html?nolock&sala=mv1400&debug'); await cp.wait_for_timeout(3000)
        E=cp.evaluate
        ok('Computador: cabecera en una fila, botón 🌙 y "Pre-Live editable"', await E("document.querySelector('header').getBoundingClientRect().height")<70 and await cp.inner_text('#temaBtn')=='🌙' and 'Pre-Live editable' in await cp.inner_text('#lockBtn'))
        ok('Computador: OBS con puntos y estado "Conectado"; sin círculos', '●' in await cp.inner_text('#obsSt') and 'Conectado' in await cp.inner_text('#status') and not await E(VIS,'.cab-srv'))
        per=await E("[...document.querySelectorAll('.dz-per-c button')].filter(e=>e.getClientRects().length).map(e=>e.textContent)")
        ok('Computador: la Consola mantiene todos los periodos', 'Entretiempo' in per and 'Final' in per, per)
        await A.close()
        ok('Sin errores en la página', not ERRS, ERRS[:3])
        await b.close()
    print(f'{sum(RES)}/{len(RES)} ok')
asyncio.run(main())
