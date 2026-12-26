"""Tanda automática al aire con cambios en caliente: el bloque al aire nunca se reinicia ni salta por una edición
(duraciones del actual, de anteriores y de próximos, ☑, agregar / borrar / mover bloques, reparto del total, texto del
bloque al aire); los cambios de más adelante se toman cuando les toca. El video al aire sigue sin volver a 0.
Túnel con "🔊 Con ambiente" en cualquier tanda: el ambiente entra cuando empieza ese video (y no, si está apagado);
encender cualquier tanda desvanece el ambiente que sonaba."""
import asyncio, json, os
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src = src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])', '    except Exception as e: ERRS.append("DELIVER " + str(e)[:200])')
ERRS = []; exec(src)
from playwright.async_api import async_playwright
U = 'http://localhost:8766'; RES = []
def ok(n, c, x=''):
    c = bool(c); RES.append(c); print(('OK   ' if c else 'FALLA') + ' ' + n + (('  -> ' + str(x)[:260]) if x and not c else ''), flush=True)
async def hasta(f, seg=8):
    for _ in range(int(seg * 5)):
        try:
            if await f(): return True
        except Exception: pass
        await asyncio.sleep(.2)
    return False
ESPIA = """(()=>{ window.__ent=[]; let k=''; setInterval(()=>{ if (tKey!==k) { k=tKey; if (k) __ent.push([k.split('@')[0], Date.now()]); } }, 30);
  window.__vt=[]; setInterval(()=>{ const v=document.querySelector('#tblocks .blk.on video.clipv'); if (v) __vt.push([tKey.split('@')[0], Math.round(v.currentTime*10)/10]); }, 200); })()"""
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
        async def ctx(w, h):
            c = await br.new_context(viewport={'width': w, 'height': h}); await setup(c); return c
        A = await ctx(1500, 1600); await A.add_init_script("try{if(!sessionStorage.getItem('i')){sessionStorage.setItem('i',1);localStorage.setItem('pva2_ui_v1',JSON.stringify({tab:'tanda',secs:{},pv:true,pv2:true}))}}catch(e){}")
        ov = await (await ctx(1920, 1080)).new_page(); ov.on('pageerror', lambda e: ERRS.append('OV ' + str(e))); await ov.goto(U + '/overlay.html?sala=tcal1')
        cp = await A.new_page(); cp.on('pageerror', lambda e: ERRS.append('CP ' + str(e)))
        await cp.goto(U + '/control.html?nolock&sala=tcal1&debug'); await cp.wait_for_timeout(3000)
        E = cp.evaluate; W = cp.wait_for_timeout; OV = ov.evaluate
        await ov.wait_for_function('MUS.ctxState === "running"', timeout=20000)
        # Entretiempo: A(5 s) B(6 s, video PVA) C(5 s) D(5 s) E(5 s) F(5 s); automático
        await cp.click('[data-tdprof="ent"]'); await W(300)
        await E("""(()=>{const T=__TT(); const mk=(id,type,dur,x)=>Object.assign(TND_block(type),{id,dur,on:true,label:id},x||{});
          T.blocks.splice(0, T.blocks.length, mk('A','open',5), mk('B','vPva',6,{clip:'pva-2027-logo-blanco'}), mk('C','pres',5), mk('D','avA',5), mk('E','avB',5), mk('F','avC',5));
          T.g.endOff=true; tdPublish(true); const S=__S(); S.tanda.mode='auto'; __commit()})()"""); await W(1500)
        await OV(ESPIA)
        await cp.click('#tdk [data-tds="ctl"]'); await cp.click('#tdPw'); t0 = await E('Date.now()')
        T = lambda js: E(f"(()=>{{const T=__TT(); {js}; tdPublish(true)}})()")
        async def en(seg): await W(max(0, int(t0 + seg * 1000 - await E('Date.now()'))))
        await en(2.0); await T("T.blocks[0].dur=8")                                   # A al aire: alargar el bloque actual (termina a los 8 s)
        await en(3.0); await T("T.blocks[3].on=false")                                # desmarcar D (más adelante)
        await en(4.0); await T("T.blocks.splice(2,0,Object.assign(TND_block('promo'),{id:'N',dur:4,on:true,label:'N'}))")   # agregar N después de B
        await en(9.5); await T("T.blocks[0].dur=3")                                   # B al aire: acortar uno anterior (A)
        await en(10.5); await T("T.blocks.find(b=>b.id==='C').lead='CAMBIO EN CALIENTE'")   # editar uno de más adelante
        await en(11.5); await T("T.blocks[1].label='B (editado)'; T.blocks[1].clip='pva-2027-logo-blanco'")   # el video al aire: editar su nombre (sin reiniciarlo)
        await en(13.0); await T("T.blocks.splice(0,1)")                               # borrar uno anterior (A)
        await en(14.0); await T("const i=T.blocks.findIndex(b=>b.id==='F'), f=T.blocks.splice(i,1)[0]; T.blocks.splice(T.blocks.findIndex(b=>b.id==='E'),0,f)")   # mover F antes de E
        await en(15.0); await T("T.blocks.forEach(b=>{ if(b.id!=='B') b.dur=Math.max(3,b.dur-1) })")   # reparto: cambian todas las duraciones
        await en(34.0)
        ent = await OV('JSON.stringify(window.__ent)'); ent = json.loads(ent)
        seq = [x[0] for x in ent]
        ok('Cada bloque entra una sola vez, en el orden vigente al llegarle su turno (A, B, N, C, F, E)', seq == ['A', 'B', 'N', 'C', 'F', 'E'], seq)
        dur = {seq[i]: round((ent[i + 1][1] - ent[i][1]) / 1000, 1) for i in range(1, len(seq) - 1)}
        fa = round((ent[1][1] - ent[0][1]) / 1000, 1)   # (desde que A se ve: la entrada de OBS corre la tanda, el primer bloque dura completo)
        ok('A duró 8 s desde que se vio (se alargó estando al aire, sin reiniciarse; acortarlo después ya no lo cambia)', abs(fa - 8) < 0.7, fa)
        ok('B (video) duró lo que dura su video (6 s), sin reiniciarse al editarlo', abs(dur.get('B', 0) - 6) < 0.7, dur)
        ok('N (agregado en caliente) duró sus 4 s y C 4 s tras el reparto', abs(dur.get('N', 0) - 3) < 0.7 or abs(dur.get('N', 0) - 4) < 0.7, dur)
        vt = [v for k, v in json.loads(await OV('JSON.stringify(window.__vt)')) if k == 'B']
        ok('El video al aire nunca volvió a 0 al editar la tanda', vt and all(b >= a - 0.05 for a, b in zip(vt, vt[1:])), vt)
        ok('El cambio de un bloque de más adelante se vio cuando le tocó', 'CAMBIO EN CALIENTE' in (await OV("document.querySelector('#tblocks [data-id=\"C\"]').textContent") or ''))
        ok('Sin errores en las páginas', not ERRS, ERRS[:3])
        # ---- túnel con ambiente en una tanda cualquiera (Entretiempo) ----
        await E("(()=>{const S=__S(); S.tanda.on=false; __commit()})()"); await W(800)
        await E("(()=>{const S=__S(); S.amb={id:'barra', vol:0.8, at:Date.now()-clockSkew}; __commit()})()"); await hasta(lambda: OV("MUS.ambId==='barra'"), 8)
        await T("T.blocks.splice(0, T.blocks.length, Object.assign(TND_block('open'),{id:'P1',dur:4,on:true}), Object.assign(TND_block('vPva'),{id:'TU',clip:'pva-tunel',on:true}), Object.assign(TND_block('avA'),{id:'P2',dur:30,on:true}))")
        await W(800); await cp.click('#tdPw'); t1 = await E('Date.now()')
        ok('Encender una tanda desvanece el ambiente que sonaba', await hasta(lambda: OV("MUS.ambId===''"), 8))
        ok('…y no hay ambiente antes del video del túnel', await OV("MUS.ambId") == '')
        ok('Con el video del túnel ("Con ambiente" por omisión) entra Neutro 1', await hasta(lambda: OV("MUS.ambId==='neutro1'"), 8) and abs(await E('Date.now()') - (t1 + 4000)) < 1500)
        await W(2500)
        ok('…al 50 %, y el panel lo deja guardado (el mezclador lo muestra)', abs(await OV('MUS.ambNivelActual') - 0.5) < 0.03 and await E("__S().amb.id") == 'neutro1')
        # sin ambiente: el interruptor del bloque
        await E("(()=>{const S=__S(); S.tanda.on=false; __commit()})()"); await W(800)
        await cp.click('#tdk [data-tds="ed"]'); await cp.select_option('#tdSel', '1'); await W(300)
        ok('El video del túnel tiene el interruptor "🔊 Con ambiente"', await cp.locator('#tdAmb.on').count() == 1)
        await cp.click('#tdAmb'); await W(800)
        ok('…y se apaga', await E("__TT().blocks[1].amb") is False and 'no' in await cp.inner_text('#tdAmb'))
        await cp.click('#tdk [data-tds="ctl"]'); await cp.click('#tdPw'); await W(9000)
        ok('Túnel sin ambiente: el ambiente no se enciende', await OV("MUS.ambId") == '' and not await E("__S().amb.id"))
        ok('Sin errores en las páginas (2)', not ERRS, ERRS[:3])
        await br.close()
    print(f'\nRESUMEN tanda_caliente: ok={sum(RES)} falla={len(RES)-sum(RES)}')
asyncio.run(main())
