"""Tanda con OBS, computador y teléfono (con su reloj 4 s adelantado y enviando cambios): la tanda automática corre limpia
en OBS (sin bloques que vuelvan ni números que salten) aunque la lance el teléfono; la Pre-visualización no muestra la
tanda al aire; un equipo con el reloj muy adelantado no deja "viejas" las imágenes nuevas de Recursos; Comienzo sigue con
la música que ya sonaba; Entretiempo y Final desvanecen el ambiente y se cambia de tanda al aire en un toque."""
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
        async def ctx(w, h, adelanto=0):
            c = await br.new_context(viewport={'width': w, 'height': h}); await setup(c)
            if adelanto: await c.add_init_script(f"(()=>{{const r=Date.now; Date.now=()=>r()+{adelanto}}})()")
            return c
        A = await ctx(1500, 1600); await A.add_init_script("try{if(!sessionStorage.getItem('i')){sessionStorage.setItem('i',1);localStorage.setItem('pva2_ui_v1',JSON.stringify({tab:'tanda',secs:{},pv:true,pv2:true}))}}catch(e){}")
        ov = await (await ctx(1920, 1080)).new_page(); ov.on('pageerror', lambda e: ERRS.append('OV ' + str(e))); await ov.goto(U + '/overlay.html?sala=tobs1')
        cp = await A.new_page(); cp.on('pageerror', lambda e: ERRS.append('CP ' + str(e)))
        await cp.goto(U + '/control.html?nolock&sala=tobs1&debug'); await cp.wait_for_timeout(3000)
        T = await ctx(420, 900, 4000); await T.add_init_script("try{if(!sessionStorage.getItem('i')){sessionStorage.setItem('i',1);localStorage.setItem('pva2_ui_v1',JSON.stringify({tab:'tanda',secs:{}}))}}catch(e){}")
        tel = await T.new_page(); tel.on('pageerror', lambda e: ERRS.append('TEL ' + str(e)))
        await tel.goto(U + '/control.html?nolock&sala=tobs1&debug'); await tel.wait_for_timeout(3500)
        E = cp.evaluate; W = cp.wait_for_timeout; OV = ov.evaluate
        await ov.wait_for_function('MUS.ctxState === "running"', timeout=20000); await W(2500)
        ok('El teléfono (reloj 4 s adelantado) calcula su desfase con OBS', abs(await tel.evaluate('clockSkew') - 4000) < 400, await tel.evaluate('clockSkew'))
        # ---- tanda automática de Comienzo (cortina 4 s, cuenta regresiva 12 s, saque) lanzada desde el teléfono ----
        await cp.click('[data-tdprof="ini"]'); await W(300)
        await E("(()=>{const T=__TT(); T.blocks.forEach(b=>{ b.on=['open','count','kickoff'].includes(b.type); if(b.type==='open') b.dur=4; if(b.type==='count'){b.mins=0;b.sg=12;} }); tdPublish(true); const S=__S(); S.tanda.mode='auto'; __commit()})()"); await W(1500)
        await tel.click('[data-tdprof="ini"]'); await tel.wait_for_timeout(300); await tel.click('#tdk [data-tds="ctl"]'); await tel.wait_for_timeout(200)
        await tel.click('#tdPw')
        seq, cuenta, pvTanda = [], [], False
        for i in range(110):
            b = await OV(BLK); k, clk = b.split('|')
            if k and (not seq or seq[-1] != k): seq.append(k)
            if k == 'count' and clk: cuenta.append(clk)
            if i % 8 == 4: await tel.evaluate("(()=>{const S=__S(); S.introSub='x'+Math.random(); __commit()})()")   # el teléfono sigue enviando cambios
            pv = await E("(()=>{const f=document.getElementById('pvf2'); return f&&f.contentWindow.document.querySelector('#tblocks .blk.on')?1:0})()")
            pvTanda = pvTanda or bool(pv)
            await asyncio.sleep(.2)
        ok('OBS: los bloques pasan una sola vez y en orden (cortina, cuenta, saque)', seq == ['open', 'count', 'kickoff'], seq)
        nums = [int(c.split(':')[0]) * 60 + int(c.split(':')[1]) for c in cuenta]
        ok('OBS: la cuenta regresiva parte en 00:12 y solo baja (sin saltos)', nums and nums[0] >= 11 and all(b <= a for a, b in zip(nums, nums[1:])) and len(set(nums)) >= 10, nums[:40])
        ok('La Pre-visualización no muestra la tanda al aire', not pvTanda)
        # ---- imagen de Recursos con un equipo de reloj muy adelantado (20 min) en la sala ----
        R = await ctx(420, 900, 20 * 60000); rapido = await R.new_page(); await rapido.goto(U + '/control.html?nolock&sala=tobs1&debug'); await rapido.wait_for_timeout(3000)
        await rapido.evaluate("(()=>{L.bimg=[...(L.bimg||[])]; commitLogos()})()"); await rapido.wait_for_timeout(1200)   # deja su lista con una marca 20 min adelante
        b = io.BytesIO(); __import__('PIL.Image', fromlist=['Image']).new('RGB', (80, 80), (30, 160, 60)).save(b, 'PNG'); png = 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
        await E(f"(()=>{{L.bimg=[...(L.bimg||[]),{{id:'auspi1',n:'Auspiciador',src:'{png}'}}]; commitLogos(); const T=__TT(); }})()")
        ok('Imagen nueva de Recursos llega a OBS aunque otro equipo tenga el reloj 20 min adelantado', await hasta(lambda: OV("(L.bimg||[]).some(x=>x.id==='auspi1')"), 6))
        ok('…y al teléfono', await hasta(lambda: tel.evaluate("(L.bimg||[]).some(x=>x.id==='auspi1')"), 6))
        await rapido.context.close()
        # ---- Comienzo sigue con la música que ya sonaba ----
        await E("(()=>{const S=__S(); S.tanda.on=false; S.music.auto=true; S.music.track='fin1'; S.music.on=true; S.music.seq++; S.music.at=Date.now()-clockSkew; S.music.pos=0; S.music.byTanda=0; __commit()})()")
        await hasta(lambda: OV("MUS.playing && MUS.trackId==='fin1'"), 15); seq0 = await E("__S().music.seq")
        await E("(()=>{const S=__S(); S.tanda.mode='manual'; __commit()})()"); await cp.click('[data-tdprof="ini"]'); await W(300); await cp.click('#tdk [data-tds="ctl"]'); await cp.click('#tdPw'); await W(2000)
        ok('Comienzo con música sonando: sigue la misma, sin reiniciarse', await E("__S().music.track") == 'fin1' and await E("__S().music.seq") == seq0 and await OV("MUS.trackId") == 'fin1')
        # ---- cambiar de tanda al aire en un toque; Entretiempo y Final desvanecen el ambiente ----
        for prof in ('ent', 'fin'):
            await E("(()=>{const S=__S(); S.amb={id:'neutro1', vol:0.5}; __commit()})()"); await hasta(lambda: OV("MUS.ambId==='neutro1'"), 8)
            await cp.click(f'[data-tdprof="{prof}"]'); await W(300)
            txt = await cp.inner_text('#tdPw')
            await cp.click('#tdPw'); await W(800)
            ok(f'{prof}: con otra tanda al aire, un toque la cambia directo', await E("__S().tanda.on && __S().tanda.prof") == prof and 'cambiar' in txt.lower(), [txt, await E("__S().tanda.prof")])
            ok(f'{prof}: el ambiente se desvanece', await E("!__S().amb.id") and await hasta(lambda: OV("MUS.ambId===''"), 8))
        ok('Sin errores en las páginas', not ERRS, ERRS[:3])
        await br.close()
    print(f'\nRESUMEN tanda_obs: ok={sum(RES)} falla={len(RES)-sum(RES)}')
asyncio.run(main())
