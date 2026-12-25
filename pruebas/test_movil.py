"""Teléfono y iPad: cabecera B4a (título + usuario; ● Guardado / ● OBS, Partido / MQTT P·F y DÍA/NOCHE al centro), pestañas G4
(grupos con ícono arriba), reloj de la Consola en una fila, periodos 1T · 2T · Final, tiempo agregado deslizante, tanda K3
(un toque por tanda, barra por bloques) y música S1/D2 (temas deslizables). El computador no cambia."""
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
            hd=await E("(()=>{const r=s=>document.querySelector(s).getBoundingClientRect();return {h:Math.round(r('header').height),sy:r('#syncSt').top,lk:r('#lockBtn').top,ob:r('#obsSt').top,sv:r('.cab-srv').top,tm:r('#temaBtn'),hx:r('header')}})()")
            ok(f'{w}px: cabecera B4a compacta (2 filas en columnas, DÍA/NOCHE al centro)', hd['h']<=106 and abs(hd['sy']-hd['lk'])<6 and abs(hd['ob']-hd['sv'])<6 and hd['ob']>hd['sy']+10 and abs((hd['tm']['left']+hd['tm']['width']/2)-(hd['hx']['left']+hd['hx']['width']/2))<40, hd)
            ok(f'{w}px: botón 🌙 NOCHE, candado "Partido", sin texto largo', await cp.inner_text('#temaBtn')=='🌙 NOCHE' and (await cp.inner_text('#lockBtn')).strip()=='🔓 Partido', [await cp.inner_text('#temaBtn'), await cp.inner_text('#lockBtn')])
            ok(f'{w}px: Guardado y OBS con punto de color, sin ✓ ni puntos ●●●', (await cp.inner_text('#syncSt')).strip()=='Guardado' and '●' not in await cp.inner_text('#obsSt') and await E("getComputedStyle(document.getElementById('obsSt'),'::before').width")=='8px' and not await E(VIS,'#status'), [await cp.inner_text('#syncSt'), await cp.inner_text('#obsSt')])
            tb=await E("[...document.querySelectorAll('.tabs > *')].map(e=>(e.dataset.tab||'g:'+e.dataset.g)+'@'+Math.round(e.getBoundingClientRect().top))")
            gr=await E("[...document.querySelectorAll('.tb-g')].map(e=>getComputedStyle(e,'::before').content)")
            fil={}; [fil.setdefault(x.split('@')[1],[]).append(x.split('@')[0]) for x in tb if not x.startswith('g:')]
            ok(f'{w}px: pestañas G4 (PARTIDO 3 · PRODUCCIÓN 3 · Recursos/Sistema)', list(fil.values())==[['pre','live','com'],['tanda','musica','fx'],['bib','sys']] and gr==['"PARTIDO"','"PRODUCCIÓN"','""'], [fil,gr])
            ok(f'{w}px: pestañas con ícono arriba del nombre', await E("(()=>{const b=document.querySelector('.tabs [data-tab=tanda]'),i=b.querySelector('.tb-i').getBoundingClientRect();return i.bottom<=b.getBoundingClientRect().top+b.getBoundingClientRect().height/2+4})()"))
            letras=await E("[...document.querySelectorAll('.cab-srv b')].map(b=>b.textContent+(b.classList.contains('ok')?'+':'-'))")
            ok(f'{w}px: círculos P (privado) y F (públicos), verde conectado / rojo sin conexión', letras and letras[0][0]=='P' and all(x[0]=='F' for x in letras[1:]) and all(x.endswith('+') for x in letras[1:]), letras)
            fila=await E("[...document.querySelector('.dz-abajo').children].map(e=>Math.round(e.getBoundingClientRect().top))")
            ok(f'{w}px: Iniciar reloj, ±1 min y Reiniciar en la misma fila', len(fila)==4 and len(set(fila))==1, fila)
            per=await E("[...document.querySelectorAll('.dz-per-c button')].filter(e=>e.getClientRects().length).map(e=>e.textContent)")
            ok(f'{w}px: periodos solo 1T · 2T · Final', per==['1T','2T','Final'], per)
            if w==440:
                await cp.click('#temaBtn'); await W(200)
                ok('Toca NOCHE: pasa a modo día y dice DÍA', await cp.inner_text('#temaBtn')=='☀️ DÍA' and await E("document.documentElement.dataset.tema")=='dia')
                await cp.click('#temaBtn'); await W(200)
                await E("__mq_setOff(true)"); await W(1500)
                ok('Servidores caídos: los círculos F se ponen rojos', await E("[...document.querySelectorAll('.cab-srv b')].every(b=>!b.classList.contains('ok'))"))
                await E("__mq_setOff(false)"); await W(2500)
                ok('Vuelven: verdes otra vez', await E("[...document.querySelectorAll('.cab-srv b')].filter(b=>b.textContent==='F').every(b=>b.classList.contains('ok'))"))
                # tiempo agregado: deslizar y soltar confirma; muestra un solo número a la vez
                caja='.dz-agr .dz-agr-caja'; await cp.locator(caja).scroll_into_view_if_needed()
                ok('Agregado: un solo número visible en el cuadro', await E("(()=>{const c=document.querySelector('.dz-agr .dz-agr-caja').getBoundingClientRect();return [...document.querySelectorAll('.dz-agr .dz-agr-caja span')].filter(s=>{const r=s.getBoundingClientRect();return r.left>=c.left-1&&r.right<=c.right+1}).length})()")==1)
                await E("(()=>{const c=document.querySelector('.dz-agr .dz-agr-caja');c.dispatchEvent(new TouchEvent('touchstart',{bubbles:true}));c.scrollLeft=c.clientWidth*3})()"); await W(700)
                ok('Mientras el dedo está encima no confirma', await E("__S().added")==0)
                await E("document.querySelector('.dz-agr .dz-agr-caja').dispatchEvent(new TouchEvent('touchend',{bubbles:true}))"); await W(900)
                ok('Al soltar y detenerse confirma +3', await E("__S().added")==3, await E("__S().added"))
                await cp.click('.dz-agr .dz-agr-f:last-of-type'); await cp.click('.dz-agr .dz-agr-f:last-of-type'); await W(1500)
                ok('Flecha › dos veces: +5', await E("__S().added")==5, await E("__S().added"))
                await E("(()=>{const c=document.querySelector('.dz-agr .dz-agr-caja');c.scrollLeft=0})()"); await W(1100)
                ok('Deslizar al 0: quita el tiempo agregado', await E("__S().added")==0, await E("__S().added"))
                await E("(()=>{__S().added=7;commit()})()"); await W(800)
                ok('Cambio desde otro lugar: el cuadro se mueve al +7 sin volver a confirmar', await E("Math.round(document.querySelector('.dz-agr .dz-agr-caja').scrollLeft/document.querySelector('.dz-agr .dz-agr-caja').clientWidth)")==7 and await E("__S().added")==7)
                await cp.click('[data-dz="reloj"]'); await W(500)
                fr=await E("[...document.querySelector('.dz-abajo').children].map(e=>Math.round(e.getBoundingClientRect().top))"); lk=await cp.inner_text('#lockBtn'); ok('Reloj corriendo: Pausar y Reiniciar siguen en la fila', len(set(fr))==1 and await E('__S().clock.running'), fr)
                await cp.click('#lockBtn'); await W(400); lk=await cp.inner_text('#lockBtn')
                ok('Candado cerrado: "🔒 Partido" destacado', lk.strip()=='🔒 Partido' and await E("document.body.classList.contains('locked')"), lk)
                # tanda K3 + P4
                k3=await E("[...document.querySelectorAll('.dz-k3b')].map(b=>b.dataset.tk)")
                ok('Tanda: un botón por tanda (Comienzo, Entretiempo, Final); el botón grande no se ve', k3==['ini','ent','fin'] and not await E(VIS,'.dz-tanda .dz-tpw'), k3)
                await cp.click('.dz-k3b[data-tk="fin"]'); await W(900)
                ok('Un toque en Final: sale al aire Final (y la pestaña Tanda queda en Final)', await E("__S().tanda.on && __S().tanda.prof")=='fin' and await E("document.querySelector('.dz-k3b[data-tk=fin]').classList.contains('on')") and await E("JSON.parse(localStorage.getItem('pva2_ui_v1')).tdProf")=='fin')
                sg=await E("[...document.querySelectorAll('.dz-k3b[data-tk=fin] .dz-tsg i')].map(i=>+getComputedStyle(i).getPropertyValue('--p'))")
                ok('Barra por bloques: un tramo por bloque y el actual avanza', len(sg)>=1 and sg[0]>0, sg)
                await cp.click('.dz-k3b[data-tk="ini"]'); await W(900)
                ok('Un toque en Comienzo con Final al aire: cambia directo a Comienzo', await E("__S().tanda.on && __S().tanda.prof")=='ini')
                await cp.click('.dz-k3b[data-tk="ini"]'); await W(900)
                ok('Otro toque en la que está al aire: la apaga', not await E("__S().tanda.on"))
                # música S1 + D2
                await E("(()=>{__S().music.on=false;__S().music.track='ini1';commit()})()"); await W(600)
                ms=cp.locator('.dz-mus-sel .dz-agr-caja'); await ms.scroll_into_view_if_needed()
                ok('Música: temas deslizables con tanda, nombre y autor · estilo · duración (sin el himno)', await E("[...document.querySelectorAll('.dz-tema')].length")==6 and 'Tunetank' in await E("document.querySelector('.dz-tema').textContent") and await E("[...document.querySelectorAll('.dz-tema')].every(t=>t.dataset.tm!=='ini3')"))
                ok('Puntos agrupados por tanda (3 grupos)', await E("document.querySelectorAll('.dz-puntos i').length")==2)
                await cp.click('.dz-mus-sel .dz-agr-f:last-of-type'); await W(1200)
                ok('Deslizar no cambia nada por sí solo', await E("__S().music.on")==False)
                t2=await E("document.querySelectorAll('.dz-tema')[+document.querySelector('.dz-mus-sel .dz-agr-caja').getAttribute('aria-valuenow')].dataset.tm")
                await cp.click('[data-dz="musica"]'); await W(700)
                ok('Reproducir: suena el tema elegido', await E("__S().music.on && __S().music.track")==t2=='ini2', [t2, await E("__S().music.track")])
                await cp.click('.dz-mus-sel .dz-agr-f:last-of-type'); await W(1200)
                ok('Con música sonando, deslizar a otro: el botón dice "Reproducir esta" y no corta', 'Reproducir esta' in await cp.inner_text('[data-dz="musica"]') and await E("__S().music.track")==t2)
                await cp.click('[data-dz="musica"]'); await W(700)
                ok('Un toque cambia al nuevo tema', await E("__S().music.on && __S().music.track")=='ent1', await E("__S().music.track"))
                await cp.click('[data-dz="musica"]'); await W(600)
                ok('Detener: la barra conserva la posición, en gris', not await E("__S().music.on") and await E("document.querySelector('.dz-musica .dz-barra').classList.contains('pausa')"))
                await cp.click('[data-dz="himno"]'); await W(600)
                ok('Himno sigue funcionando', await E("__S().music.on && __S().music.track")=='ini3')
                await cp.click('[data-dz="himno"]'); await W(400)
                ok('Reproducir en una sola línea', await E("(()=>{const b=document.querySelector('[data-dz=musica]');return b.getBoundingClientRect().height<70})()"))
            await A.close()
        # computador: igual que antes
        A=await b.new_context(viewport={'width':1400,'height':900}); await setup(A); await A.add_init_script(INI)
        cp=await A.new_page(); await cp.goto(U+'/control.html?nolock&sala=mv1400&debug'); await cp.wait_for_timeout(3000)
        E=cp.evaluate
        ok('Computador: sin tarjetas de tanda ni selector de temas (botón grande y nombre del tema como antes)', await E(VIS,'.dz-tanda .dz-tpw') and not await E(VIS,'.dz-k3') and not await E(VIS,'.dz-mus-sel') and await E(VIS,'.dz-musica .dz-mn'))
        ok('Computador: pestañas como antes (en fila, ícono al lado), sin títulos de grupo', not await E(VIS,'.tb-g') and await E("getComputedStyle(document.querySelector('.tabs')).display")=='flex' and await cp.inner_text('.tabs [data-tab=tanda]')=='📺 Tanda')
        ok('Computador: cabecera en una fila, botón 🌙 y "Pre-Live editable"', await E("document.querySelector('header').getBoundingClientRect().height")<70 and await cp.inner_text('#temaBtn')=='🌙' and 'Pre-Live editable' in await cp.inner_text('#lockBtn'))
        ok('Computador: OBS con puntos y estado "Conectado"; sin círculos', '●' in await cp.inner_text('#obsSt') and 'Conectado' in await cp.inner_text('#status') and not await E(VIS,'.cab-srv'))
        per=await E("[...document.querySelectorAll('.dz-per-c button')].filter(e=>e.getClientRects().length).map(e=>e.textContent)")
        ok('Computador: la Consola mantiene todos los periodos', 'Entretiempo' in per and 'Final' in per, per)
        await A.close()
        ok('Sin errores en la página', not ERRS, ERRS[:3])
        await b.close()
    print(f'{sum(RES)}/{len(RES)} ok')
asyncio.run(main())
