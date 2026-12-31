"""Pruebas del ambiente de estadio en loop (pestaña 🎆 Efectos): canal propio, a mano, y salida con la tanda Entretiempo."""
import asyncio, json
src = open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src = src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])', '    except Exception as e: ERRS.append("DELIVER " + str(e)[:200])')
ERRS = []; exec(src)
from playwright.async_api import async_playwright
U = 'http://localhost:8766'; RES = []
def ok(area, name, cond, extra=''):
    RES.append(dict(area=area, caso=name, ok=bool(cond), detalle=str(extra))); print(('✅' if cond else '❌'), area, '|', name, '|', extra, flush=True)

async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
        A = await br.new_context(viewport={'width': 1500, 'height': 1300}); await setup(A)
        await A.add_init_script("try{localStorage.setItem('pva2_ui_v1',JSON.stringify({tab:'fx',secs:{},pv:false,pv2:false}))}catch(e){}")
        B = await br.new_context(viewport={'width': 1920, 'height': 1080}); await setup(B)
        ov = await B.new_page(); ov.on('pageerror', lambda e: ERRS.append('OV ' + str(e)))
        ov.on('console', lambda m: m.type == 'error' and 'fonts' not in m.text and 'TUNNEL' not in m.text and ERRS.append('OVc ' + m.text))
        await ov.goto(U + '/overlay.html?sala=amb01')
        cp = await A.new_page(); cp.on('pageerror', lambda e: ERRS.append('CP ' + str(e)))
        cp.on('console', lambda m: m.type == 'error' and 'fonts' not in m.text and 'TUNNEL' not in m.text and ERRS.append('CPc ' + m.text))
        await cp.goto(U + '/control.html?nolock&sala=amb01&debug'); await cp.wait_for_timeout(3000)
        W = lambda ms=500: cp.wait_for_timeout(ms)
        OV = lambda js: ov.evaluate(js)
        E_ = lambda js: cp.evaluate(js)

        tab = lambda t: cp.evaluate(f"document.querySelector('.tabs [data-tab=\"{t}\"]').click()")
        G = 'MUS.ambSon ? MUS.ambSon.g.gain.value : -1'
        await ov.wait_for_function('MUS.ctxState === "running"', timeout=20000); await W(6000)
        ok('Botones', 'Están los cuatro ambientes, apagados', await cp.locator('#fxk [data-amb]').count() == 4 and await cp.locator('#fxk [data-amb].on').count() == 0)
        ok('Botones', 'Al abrir no suena nada', await OV('MUS.ambId') == '')

        # --- a mano, junto con la música y la pirotecnia
        await cp.click('[data-amb="neutro1"]'); await ov.wait_for_function('MUS.ambId==="neutro1"', timeout=8000); await W(2200)
        ok('Encender', 'Un toque lo enciende en OBS, en loop de 3 a 83 s', await OV('[MUS.ambSon.s.loop, MUS.ambSon.s.loopStart, MUS.ambSon.s.loopEnd]') == [True, 3, 83])
        ok('Encender', 'Se oye de verdad', max(await OV('MUS.meter().map(x=>x.rms)')) > -40, await OV('MUS.meter().map(x=>x.rms)'))
        ok('Panel', 'El botón queda encendido y confirma OBS', 'en OBS' in await cp.inner_text('[data-amb="neutro1"]') and 'air' in await cp.get_attribute('.tabs [data-tab="fx"]', 'class'))
        ok('Panel', 'El panel no baja el audio si no se escucha aquí', await cp.evaluate('MUE.ambId') == '')
        await tab('musica'); await cp.click('#muPlay'); await ov.wait_for_function('MUS.playing', timeout=20000); await W(500); await tab('fx')
        await cp.click('[data-fx="piro"]'); await ov.wait_for_function('MUS.fxId==="piro"', timeout=8000)
        ok('Canal propio', 'Suena junto con la música y la pirotecnia', await OV('MUS.playing && MUS.ambId==="neutro1" && MUS.fxId==="piro"'))
        await cp.click('#fxStop'); await W(600)
        ok('Canal propio', 'Detener el efecto no lo corta', await OV('MUS.ambId') == 'neutro1' and await OV(G) > 0.99)
        await cp.evaluate("document.querySelector('.tabs [data-tab=\"musica\"]').click()"); await cp.click('#muPlay'); await ov.wait_for_function('!MUS.playing', timeout=8000); await tab('fx')
        ok('Canal propio', 'Detener la música no lo corta', await OV('MUS.ambId') == 'neutro1')
        await cp.fill('#ambVol', '40'); await cp.dispatch_event('#ambVol', 'input'); await W(900)
        ok('Volumen', 'Su volumen llega a OBS y no toca los otros', abs(await OV('MUS.ambG.gain.value') - .4) < .02 and await OV('S.fx.vol') == .8 and await OV('S.music.vol') == .8, await OV('MUS.ambG.gain.value'))
        s0 = await OV('(window.__s=MUS.ambSon,1)'); await ov.evaluate('musApply()')
        ok('Volumen', 'Cambiar el volumen no lo reinicia', await OV('window.__s===MUS.ambSon'))

        # --- cambio, unión del loop, recarga y apagado
        await cp.click('[data-amb="neutro2"]'); await ov.wait_for_function('MUS.ambId==="neutro2"', timeout=8000); await W(400)
        ok('Cambiar', 'El otro ambiente reemplaza al primero (uno a la vez)', await cp.locator('#fxk [data-amb].on').count() == 1)
        for a in ('neutro1', 'neutro2', 'barra', 'leon'):
            r = await OV("""(async()=>{const f=ambDe('%s'),b=await MUS.audio().decodeAudioData(await(await fetch(f.audio)).arrayBuffer()),T=async lp=>{const o=new OfflineAudioContext(1,48000*4,48000),s=o.createBufferSource();
              s.buffer=b;s.loop=lp;s.loopStart=f.ls;s.loopEnd=f.le;s.connect(o.destination);s.start(0,f.le-2);return(await o.startRendering()).getChannelData(0)},x=await T(true),y=await T(false);
              let q=0,p=0;for(let k=96000;k<96000+36000;k++){q+=(x[k]-y[k])**2;p+=y[k]**2}let j=0,m=0;for(let k=1;k<x.length;k++){const d=Math.abs(x[k]-x[k-1]);if(Math.abs(k-96000)<200)j=Math.max(j,d);else m=Math.max(m,d)}
              return [10*Math.log10(q/p),j,m]})()""" % a)
            ok('Loop', f'{a}: la unión es idéntica a la continuación de la pista y sin clic', r[0] < -20 and r[1] <= r[2], [round(v, 3) for v in r])
        # --- cruce de 6 s: parejo, y desde donde va si se cambia a la mitad
        await W(4500)
        for de, a in (('neutro2', 'barra'), ('barra', 'neutro1'), ('neutro1', 'leon'), ('leon', 'neutro2')):
            await OV("window.__h=[];window.__a=MUS.ambSon;window.__iv=setInterval(()=>{const b=MUS.ambSon;if(b&&b!==__a)__h.push([performance.now(),__a.g.gain.value,b.g.gain.value])},40);0")
            await cp.click(f'[data-amb="{a}"]'); await ov.wait_for_function(f'MUS.ambId==="{a}"', timeout=10000); await W(6600)
            h = await OV('clearInterval(__iv),__h'); e = [x[1] ** 2 + x[2] ** 2 for x in h if x[2] > .02]
            d = (next(x for x in h if x[1] < .01)[0] - h[0][0]) / 1000
            ok('Cruce', f'{de} → {a}: dura 6 s y el total no baja ni sube', 5.4 < d < 6.5 and min(e) > .93 and max(e) < 1.07, [round(d, 2), round(min(e), 3), round(max(e), 3)])
        await OV('window.__a=MUS.ambSon,0'); await cp.click('[data-amb="barra"]'); await ov.wait_for_function('MUS.ambId==="barra"', timeout=10000); await W(2500)
        await OV("window.__b=MUS.ambSon;window.__h=[];window.__iv=setInterval(()=>__h.push(__b.g.gain.value),20);0")
        await cp.click('[data-amb="neutro2"]'); await ov.wait_for_function('MUS.ambId==="neutro2"', timeout=10000); await W(6600)
        h = await OV('clearInterval(__iv),__h')
        ok('Cruce', 'Cambiar a mitad de un cruce sigue desde donde iba, sin saltos', max(abs(x - y) for x, y in zip(h, h[1:])) < .08 and h[-1] < .01 and await OV('__a.g.gain.value') < .01, round(max(abs(x - y) for x, y in zip(h, h[1:])), 3))
        await ov.reload(); await ov.wait_for_function('typeof MUS!=="undefined" && MUS.ambId==="neutro2"', timeout=20000)
        ok('Recarga', 'Al recargar OBS el ambiente encendido vuelve solo', abs(await OV('MUS.ambG.gain.value') - .4) < .02)
        await cp.click('[data-amb="neutro2"]'); await ov.wait_for_function('MUS.ambId===""', timeout=8000)
        ok('Apagar', 'Otro toque lo apaga', await cp.locator('#fxk [data-amb].on').count() == 0)
        await cp.click('[data-amb="neutro1"]'); await cp.click('[data-amb="neutro2"]'); await cp.click('[data-amb="neutro1"]'); await W(8000)
        ok('Apagar', 'Toques rápidos: queda el último', await OV('MUS.ambId') == 'neutro1' and await cp.evaluate('__S().amb.id') == 'neutro1')

        # --- tandas: cualquier tanda lo desvanece sobre su música (Comienzo, Final, Entretiempo)
        await tab('tanda'); await W(600)
        await cp.click('[data-tdprof="ini"]'); await W(300); await cp.click('#tdPw'); await ov.wait_for_function('S.tanda.on && S.tanda.prof==="ini"', timeout=20000)
        ok('Tanda', 'Comienzo: el ambiente que sonaba se desvanece (vuelve solo con un túnel "Con ambiente")', await ov.wait_for_function('MUS.ambId===""', timeout=9000) is not None)
        await cp.click('#tdPw'); await ov.wait_for_function('!S.tanda.on', timeout=8000); await W(5500)
        await tab('fx'); await cp.click('[data-amb="neutro1"]'); await ov.wait_for_function('MUS.ambId==="neutro1"', timeout=8000); await W(2500); await tab('tanda'); await W(300)
        await cp.click('[data-tdprof="fin"]'); await W(300); await cp.click('#tdPw'); await ov.wait_for_function('S.tanda.on && S.tanda.prof==="fin"', timeout=20000)
        ok('Tanda', 'Final: el ambiente se desvanece', await E_("!__S().amb.id") and await ov.wait_for_function('MUS.ambId===""', timeout=9000) is not None)
        await cp.click('#tdPw'); await ov.wait_for_function('!S.tanda.on', timeout=8000); await W(5500)
        await tab('fx'); await cp.click('[data-amb="neutro1"]'); await ov.wait_for_function('MUS.ambId==="neutro1"', timeout=8000); await W(2500); await tab('tanda'); await W(300)
        await cp.click('[data-tdprof="ent"]'); await W(300)
        await OV("""window.__h=[];window.__a=MUS.ambSon;window.__iv=setInterval(()=>{const L=MUS.live;__h.push([performance.now(),__a.g.gain.value,L?L.g.gain.value:0,S.tanda.on?1:0,MUS.status.state])},50);0""")
        await cp.click('#tdPw'); await W(8500); h = await OV('clearInterval(__iv),__h')
        ini = next(x for x in h if x[1] < .99); fin = next(x for x in h if x[1] < .01); dur = (fin[0] - ini[0]) / 1000
        ok('Entretiempo', 'El ambiente baja en unos 4 s', 3.5 < dur < 4.5, f'{dur:.2f} s')
        ok('Entretiempo', 'Baja cuando la música de la tanda ya entró', ini[4] == 'playing', ini)
        med = [x for x in h if .3 < x[1] < .6]
        ok('Entretiempo', 'Se sobrepone a la música: a mitad del desvanecido la música ya está arriba', med and min(x[2] for x in med) > .9, len(med))
        sil = [x for x in h if max(x[1], x[2]) < .5]
        ok('Entretiempo', 'Nunca queda un vacío entre los dos', not sil, sil[:2])
        await tab('fx'); await W(300)
        ok('Entretiempo', 'El botón queda apagado', await cp.locator('#fxk [data-amb].on').count() == 0 and await cp.evaluate('__S().amb.id') == '')
        await cp.click('[data-amb="neutro1"]'); await W(2500)
        ok('Entretiempo', 'Durante la tanda se puede volver a encender a mano', await OV('MUS.ambId') == 'neutro1' and await OV(G) > .99)
        await cp.click('[data-amb="neutro1"]'); await W(600)
        await tab('tanda'); await cp.click('#tdPw'); await W(6500)
        ok('Entretiempo', 'Al terminar la tanda no vuelve solo', await OV('MUS.ambId') == '')
        # sin música automática también baja
        await tab('musica'); await cp.uncheck('#muAuto'); await tab('fx'); await cp.click('[data-amb="neutro2"]'); await ov.wait_for_function('MUS.ambId==="neutro2"', timeout=8000)
        await tab('tanda'); await cp.click('#tdPw'); await ov.wait_for_function('MUS.ambId===""', timeout=3000); await W(500)
        ok('Entretiempo', 'Sin música automática también se desvanece, y la música de Entretiempo entra igual', await E_("__S().music.on && __S().music.track.startsWith('ent')"))
        await cp.click('#tdPw'); await W(1000)

        # --- escuchar aquí
        await tab('musica'); await cp.check('#muMon'); await tab('fx'); await cp.click('[data-amb="neutro1"]'); await cp.wait_for_function('MUE.ambId==="neutro1"', timeout=8000)
        ok('Escuchar aquí', 'El panel lo toca solo con esa opción', True)
        await tab('musica'); await cp.uncheck('#muMon'); await cp.wait_for_function('MUE.ambId===""', timeout=8000)
        ok('Escuchar aquí', 'Al desmarcarla el panel lo suelta y OBS sigue', await OV('MUS.ambId') == 'neutro1')
        await tab('fx'); await cp.screenshot(path='/tmp/amb_panel.png')
        await cp.set_viewport_size({'width': 390, 'height': 844}); await W(500); await cp.locator('#ambVol').scroll_into_view_if_needed(); await cp.screenshot(path='/tmp/amb_movil.png')
        ok('Errores', 'Sin errores en la consola', not ERRS, ERRS[:4])
        await br.close()

asyncio.run(main())
fail = [r for r in RES if not r['ok']]
print(f'\n{len(RES) - len(fail)}/{len(RES)} pruebas OK')
