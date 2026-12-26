"""Entrada de la tanda (opción A): lo que tarda OBS en mostrar el primer bloque (espera de la música + cortina) corre la
tanda, así el primer bloque se ve con su duración completa; el panel recibe esa entrada y va al mismo ritmo que OBS."""
import asyncio, json, os, base64, io
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src = src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])', '    except Exception as e: ERRS.append("DELIVER " + str(e)[:200])')
ERRS = []; exec(src)
from playwright.async_api import async_playwright
U = 'http://localhost:8766'; RES = []
def ok(n, c, x=''):
    c = bool(c); RES.append(c); print(('OK   ' if c else 'FALLA') + ' ' + n + (('  -> ' + str(x)[:240]) if x and not c else ''), flush=True)
async def hasta(f, seg=8):
    for _ in range(int(seg * 5)):
        try:
            if await f(): return True
        except Exception: pass
        await asyncio.sleep(.2)
    return False
BLK = "(()=>{const b=document.querySelector('#tblocks .blk.on'); const c=b&&b.querySelector('.clk'); return (b?(b.className.match(/k-(\\w+)/)||[])[1]:'')+'|'+(c?c.textContent:'')})()"
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
        async def ctx(w, h):
            c = await br.new_context(viewport={'width': w, 'height': h}); await setup(c); return c
        A = await ctx(1500, 1400); await A.add_init_script("try{if(!sessionStorage.getItem('i')){sessionStorage.setItem('i',1);localStorage.setItem('pva2_ui_v1',JSON.stringify({tab:'tanda',secs:{}}))}}catch(e){}")
        ov = await (await ctx(1920, 1080)).new_page(); ov.on('pageerror', lambda e: ERRS.append('OV ' + str(e))); await ov.goto(U + '/overlay.html?sala=tent1')
        cp = await A.new_page(); cp.on('pageerror', lambda e: ERRS.append('CP ' + str(e)))
        await cp.goto(U + '/control.html?nolock&sala=tent1&debug'); await cp.wait_for_timeout(3000)
        E = cp.evaluate; W = cp.wait_for_timeout; OV = ov.evaluate
        await ov.wait_for_function('MUS.ctxState === "running"', timeout=20000); await W(2000)
        await cp.click('[data-tdprof="ini"]'); await W(300)
        await E("(()=>{const T=__TT(); T.blocks.forEach(b=>{ b.on=['open','kickoff'].includes(b.type); if(b.type==='open') b.dur=4; if(b.type==='kickoff') b.dur=4; }); tdPublish(true); const S=__S(); S.tanda.mode='auto'; __commit()})()"); await W(800)
        await cp.click('#tdk [data-tds="ctl"]'); await W(200)
        await cp.click('#tdPw'); t_click = await OV('Date.now()')
        t0 = t1 = None; prev = ''
        for i in range(80):
            b = (await OV(BLK)).split('|')[0]; t = await OV('Date.now()')
            if b == 'open' and t0 is None: t0 = t
            if t0 and b and b != 'open' and t1 is None: t1 = t; break
            await asyncio.sleep(.1)
        ent = await OV('[TND_ENTRADA.k, TND_ENTRADA.ms]')
        ok('OBS mide la entrada del primer bloque (música + cortina)', ent[0] and 300 <= ent[1] <= 3000, ent)
        ok('El primer bloque se ve con su duración completa (4 s)', t0 and t1 and 3.75 <= (t1 - t0) / 1000 <= 4.6, [t0 and t0 - t_click, t1 and t0 and t1 - t0])
        await W(600)
        pe = await E('[TND_ENTRADA.k, TND_ENTRADA.ms]')
        ok('El panel recibe la misma entrada que OBS (va al mismo ritmo)', pe == ent, [pe, ent])
        k1 = await OV("(()=>{const b=document.querySelector('#tblocks .blk.on');return b&&b.className})()")
        await E("(()=>{const T=__TT(); const b=T.blocks.find(b=>b.type==='kickoff'); b.label=(b.label||'')+' x'; tdPublish(true)})()"); await W(900)
        ok('Un cambio en caliente no vuelve a medir ni reinicia', await OV('[TND_ENTRADA.k, TND_ENTRADA.ms]') == ent)
        await cp.click('#tdPw'); await W(1500); await cp.click('#tdPw'); await W(2500)
        ent2 = await OV('[TND_ENTRADA.k, TND_ENTRADA.ms]')
        ok('Al volver a encender se mide de nuevo (otra tanda)', ent2[0] and ent2[0] != ent[0], [ent, ent2])
        ok('Sin errores', not ERRS, ERRS[:3])
        await br.close()
    print(f'{sum(RES)}/{len(RES)} ok')
asyncio.run(main())
