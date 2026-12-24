"""Túnel de salida y himno: con el video del túnel entra el ambiente Neutro 1 al 50 % (justo al empezar el video y hasta
la tanda Entretiempo); el himno del Campeonato Nacional suena una sola vez desde el botón del panel táctil y, mientras
suena, el ambiente baja al 30 % y luego vuelve de a poco al 50 %. La música de Entretiempo entra aunque la música
automática esté desactivada."""
import asyncio, json, os
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src = src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])', '    except Exception as e: ERRS.append("DELIVER " + str(e)[:200])')
ERRS = []; exec(src)
from playwright.async_api import async_playwright
U = 'http://localhost:8766'; RES = []
def ok(n, c, x=''):
    c = bool(c); RES.append(c); print(('OK   ' if c else 'FALLA') + ' ' + n + (('  -> ' + str(x)[:220]) if x and not c else ''), flush=True)
async def hasta(f, seg=8):
    for _ in range(int(seg * 5)):
        try:
            if await f(): return True
        except Exception: pass
        await asyncio.sleep(.2)
    return False
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
        A = await br.new_context(viewport={'width': 1500, 'height': 1600}); await setup(A)
        await A.add_init_script("try{if(!sessionStorage.getItem('i')){sessionStorage.setItem('i',1);localStorage.setItem('pva2_ui_v1',JSON.stringify({tab:'tanda',secs:{},pv:false,pv2:false}))}}catch(e){}")
        B = await br.new_context(viewport={'width': 1920, 'height': 1080}); await setup(B)
        ov = await B.new_page(); ov.on('pageerror', lambda e: ERRS.append('OV ' + str(e))); await ov.goto(U + '/overlay.html?sala=himno1')
        cp = await A.new_page(); cp.on('pageerror', lambda e: ERRS.append('CP ' + str(e)))
        await cp.goto(U + '/control.html?nolock&sala=himno1&debug'); await cp.wait_for_timeout(3500)
        E = cp.evaluate; W = cp.wait_for_timeout; OV = ov.evaluate
        NIV = 'MUS.ambNivelActual'
        await ov.wait_for_function('MUS.ctxState === "running"', timeout=20000)
        # Previa: un bloque de 3 s y después el video del túnel; modo automático; música automática desactivada
        await cp.click('[data-tdprof="ini"]'); await W(300)
        await E("(()=>{const T=__TT(); T.blocks.forEach(b=>b.on=false); T.blocks.unshift({id:'tun1',type:'vPva',clip:'pva-tunel',on:true,dur:13}); T.blocks.unshift({id:'pre1',type:'open',on:true,dur:3,label:'ANTES'}); tdPublish(true); const S=__S(); S.music.auto=false; S.tanda.mode='auto'; __commit()})()"); await W(800)
        await cp.click('#tdk [data-tds="ctl"]'); await W(200)
        await cp.click('#tdPw'); t0 = await E("__S().tanda.at"); await W(400)
        a = await E("__S().amb")
        ok('Al lanzar la tanda: el ambiente queda programado para el túnel (Neutro 1 al 50 %)', a and a['id'] == 'neutro1' and abs(a['vol'] - 0.5) < 1e-9 and abs(a['desde'] - (t0 + 3000)) < 50, a)
        ok('…y no suena antes del video del túnel', await OV('MUS.ambId') == '')
        ok('Empieza justo con el video del túnel', await hasta(lambda: OV("MUS.ambId==='neutro1'"), 6) and abs(await OV('Date.now()-clockSkew') - (t0 + 3000)) < 900, await OV('Date.now()-clockSkew') - (t0 + 3000))
        await W(2500)
        ok('…al 50 %', abs(await OV(NIV) - 0.5) < 0.03, await OV(NIV))
        ok('La música automática desactivada no se lanzó con la Previa', not (await E("__S().music.on")))
        # el himno, desde el panel táctil (diseño Consola)
        await E("localStorage.setItem('pva2_diseno', JSON.stringify({d:'consola'})); PVA_UI.estado.tab='live'"); await cp.reload(); await W(3500)
        await E("PVA_UI.estado.tab='live'"); await W(500)
        ok('Panel táctil: botón 🇨🇱 Himno', await cp.locator('[data-dz="himno"]').count() == 1)
        await cp.click('[data-dz="himno"]')
        ok('El himno suena en OBS', await hasta(lambda: OV("MUS.playing && MUS.trackId==='ini3'"), 15))
        await W(2500)
        ok('…y el ambiente baja al 30 %', abs(await OV(NIV) - 0.3) < 0.03 and await OV("MUS.ambId") == 'neutro1', await OV(NIV))
        ok('El himno suena una sola vez (nunca en loop)', await E("musPos(Object.assign({}, __S().music, {mode:'loop'}), Date.now()+200000).ended"))
        ok('El botón muestra que está sonando', 'Himno' in await cp.inner_text('[data-dz="himno"]') and await cp.locator('[data-dz="himno"].on').count() == 1)
        # se adelanta al final del himno: al terminar, el ambiente vuelve de a poco al 50 %
        await E("(()=>{const m=__S().music; m.pos=91; m.at=Date.now(); m.seq++; __commit()})()")
        fin = await E("(()=>{const m=__S().music; return m.at + (musTrack('ini3').dur - m.pos)*1000})()")
        await hasta(lambda: OV(f"Date.now()-clockSkew > {fin}+800"), 15)
        v1 = await OV(NIV)
        ok('Al terminar el himno el ambiente sube de a poco (no de golpe)', 0.31 < v1 < 0.48, v1)
        await W(5000)
        ok('…hasta volver al 50 %', abs(await OV(NIV) - 0.5) < 0.03, await OV(NIV))
        # detenerlo antes de tiempo también lo devuelve
        await cp.click('[data-dz="himno"]'); await hasta(lambda: OV("MUS.playing && MUS.trackId==='ini3'"), 15); await W(2500)
        await cp.click('[data-dz="himno"]'); await W(600)
        ok('Otro toque detiene el himno', not await E("__S().music.on"))
        await W(5500)
        ok('…y el ambiente vuelve al 50 %', abs(await OV(NIV) - 0.5) < 0.03, await OV(NIV))
        # a mano manda: subir el volumen del ambiente no lo pisa la tanda
        await E("(()=>{const S=__S(); S.amb=Object.assign({}, S.amb, {vol:0.8}); __commit()})()"); await W(1500)
        ok('Volumen del ambiente a mano: se respeta', abs(await OV(NIV) - 0.8) < 0.03, await OV(NIV))
        # Entretiempo: apaga el ambiente y su música entra aunque la automática esté desactivada
        await E("localStorage.setItem('pva2_diseno', JSON.stringify({d:'clasico'}))"); await cp.reload(); await W(3500)
        # ---- mezclador del ambiente (como OBS): el fader muestra el nivel real ----
        await E("(()=>{const S=__S(); S.amb=Object.assign({}, S.amb, {vol:0.5}); __commit()})()"); await E("PVA_UI.estado.tab='fx'"); await W(2500)
        ok('Mezclador: un solo fader para los tres ambientes, al 50 %', await cp.locator('#ambMez #ambVol').count() == 1 and await cp.input_value('#ambVol') == '50' and '50%' in await cp.inner_text('#ambPct') and '-6.0 dB' in await cp.inner_text('#ambPct'), await cp.inner_text('#ambPct'))
        ok('…con el medidor del nivel real de OBS (pico en dB)', 'dB' in await cp.inner_text('#ambDb') and '-inf' not in await cp.inner_text('#ambDb'), await cp.inner_text('#ambDb'))
        await E("(()=>{const m=__S().music; m.track='ini3'; m.on=true; m.seq++; m.at=Date.now(); m.pos=0; m.byTanda=0; __commit()})()")
        ok('Con el himno, el fader baja solo al 30 %', await hasta(lambda: cp.evaluate("document.getElementById('ambVol').value==='30'"), 12), await cp.input_value('#ambVol'))
        ok('…y lo dice', 'Himno' in await cp.inner_text('#ambBajado') and '50%' in await cp.inner_text('#ambBajado'))
        await cp.locator('#ambMez').screenshot(path='/tmp/ov/mezclador_himno.png')
        await E("(()=>{const m=__S().music; m.on=false; __commit()})()")
        ok('Al terminar vuelve de a poco al 50 % (pasa por valores intermedios)', await hasta(lambda: cp.evaluate("(()=>{const v=+document.getElementById('ambVol').value; return v>30 && v<50})()"), 6))
        ok('…hasta el 50 %', await hasta(lambda: cp.evaluate("document.getElementById('ambVol').value==='50'"), 10), await cp.input_value('#ambVol'))
        await cp.fill('#ambVol', '70'); await cp.dispatch_event('#ambVol', 'input'); await W(1500)
        ok('Mover el fader cambia el volumen (en OBS también)', abs(await E("__S().amb.vol") - 0.7) < 0.01 and abs(await OV(NIV) - 0.7) < 0.03, await OV(NIV))
        await cp.locator('#ambMez').screenshot(path='/tmp/ov/mezclador.png')
        await E("PVA_UI.estado.tab='tanda'"); await W(400); await cp.click('#tdk [data-tds="ctl"]'); await W(200)
        await E("(()=>{const S=__S(); S.tanda.on=false; __commit()})()"); await W(500)   # la Previa ya terminó: apagada
        await cp.click('[data-tdprof="ent"]'); await W(300); await cp.click('#tdPw'); await W(800)
        m = await E("__S().music")
        ok('Entretiempo: su música entra aunque "Música automática con la tanda" esté desactivado', m['on'] and m['track'].startswith('ent') and m['auto'] is False, [m['on'], m['track'], m['auto']])
        ok('…y el ambiente se apaga', await E("!__S().amb.id") and await hasta(lambda: OV("MUS.ambId===''"), 8))
        ok('Sin errores en las páginas', not ERRS, ERRS[:3])
        await br.close()
    print(f'\nRESUMEN himno: ok={sum(RES)} falla={len(RES)-sum(RES)}')
asyncio.run(main())
