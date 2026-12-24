"""Cuenta regresiva de la tanda: minutos y segundos, un solo tiempo en todo el panel (editor, lista, total, miniatura)
y en OBS; la duración de la cuenta regresiva y de la cortina de salida no se edita aparte (la fijan sus campos)."""
import asyncio, os, json
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src=src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])','    except Exception as e: ERRS.append("DELIVER "+str(e)[:200])')
ERRS=[]; exec(src)
from playwright.async_api import async_playwright
U='http://localhost:8766'; RES=[]
def ok(n,c,x=''):
    c=bool(c); RES.append(c); print(('OK   ' if c else 'FALLA')+' '+n+(('  -> '+str(x)[:200]) if x and not c else ''), flush=True)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        A=await b.new_context(viewport={'width':1400,'height':2600}); await setup(A)
        B=await b.new_context(viewport={'width':1920,'height':1080}); await setup(B)
        ov=await B.new_page(); ov.on('pageerror',lambda e:ERRS.append('OV '+str(e))); await ov.goto(U+'/overlay.html?sala=cr01&preview')
        cp=await A.new_page(); cp.on('pageerror',lambda e:ERRS.append('CP '+str(e)))
        await cp.goto(U+'/control.html?sala=cr01&nolock&debug'); await cp.wait_for_timeout(3500)
        E=cp.evaluate; W=cp.wait_for_timeout
        ok('Tanda antigua (solo minutos): 5 min = 300 s', await E("[TND_secs({type:'count',mins:5}), TND_secs({type:'count'}), TND_secs({type:'count',mins:0,sg:45})]")==[300,300,45])
        await cp.click('.tabs [data-tab="tanda"]'); await W(500)
        await cp.click('[data-tdprof="ini"]'); await W(500)
        j=await E("TT.blocks.findIndex(b=>b.type==='count')")
        # solo la cuenta regresiva incluida: la miniatura del diseño Consola la muestra primero
        await E(f"(()=>{{TT.blocks.forEach((b,i)=>{{ if(i!=={j}) b.on=false }}); tdPublish(true)}})()"); await W(500)
        await cp.click('#tdk [data-tds="ed"]'); await cp.select_option('#tdSel', str(j)); await W(400)
        ok('Campos Minutos y Segundos', await cp.locator('#tdFields [data-tdp="mins"]').count()==1 and await cp.locator('#tdFields [data-tdp="sg"]').count()==1)
        await cp.fill('#tdFields [data-tdp="mins"]','2'); await cp.fill('#tdFields [data-tdp="sg"]','30'); await W(900)
        ok('2 min 30 s: la duración no se edita aparte y muestra 150 s', await cp.is_disabled('#tdDur') and await cp.input_value('#tdDur')=='150' and '2:30' in await cp.inner_text('#tdDurFija'), [await cp.input_value('#tdDur'), await cp.inner_text('#tdDurFija')])
        await cp.click('#tdk [data-tds="ctl"]'); await W(500)
        fila=await cp.inner_text(f'#tdList .bl:nth-child({j+1})')
        ok('La lista de bloques dice 150 s', '150 s' in fila, fila)
        tot=await E("document.body.innerText")
        ok('El total de la tanda cuenta 2:30 de cuenta regresiva', 'cuenta regresiva 2:30' in tot, '')
        await cp.click('#tdk [data-tds="ed"]'); await W(300)
        await cp.fill('#tdFields [data-tdp="sg"]','75'); await W(700)
        ok('Segundos sobre 59: quedan en 59', await E(f"TT.blocks[{j}].sg")==59 and await cp.input_value('#tdDur')=='179')
        await cp.fill('#tdFields [data-tdp="sg"]','30'); await W(700)
        # OBS (vista previa): el reloj parte en 02:30 y baja
        await cp.click('#tdk [data-tds="ctl"]'); await W(300); await cp.click(f'#tdList .bl:nth-child({j+1}) .nm'); await W(1500)
        pv=await (await cp.query_selector('#pvf2')).content_frame()
        c1=await pv.evaluate("(document.querySelector('#tblocks .blk.on .clk')||{}).textContent||''")
        ok('Vista previa (como OBS): el reloj parte en 02:30 (no en 02:00)', c1 in ('02:30','02:29','02:28'), c1)
        await W(2200)
        c2=await pv.evaluate("(document.querySelector('#tblocks .blk.on .clk')||{}).textContent||''")
        ok('…y va bajando', c2 < c1 and c2.startswith('02:2'), [c1, c2])
        await E("tdReviewEnd()"); await W(300)
        # cortina de salida: también la fija su campo
        await cp.click('[data-tdprof="ent"]'); await W(500); await cp.click('#tdk [data-tds="ed"]'); await W(300)
        k=await E("TT.blocks.findIndex(b=>b.type==='close')")
        await cp.select_option('#tdSel', str(k)); await W(400)
        await cp.fill('#tdFields [data-tdp="secs"]','15'); await W(700)
        ok('Cortina de salida: la duración la fija "Segundos de cuenta regresiva" (15 s)', await cp.is_disabled('#tdDur') and await cp.input_value('#tdDur')=='15')
        k2=await E("TT.blocks.findIndex(b=>b.type==='open')"); await cp.select_option('#tdSel', str(k2)); await W(400)
        ok('Un bloque común sigue con su duración editable', not await cp.is_disabled('#tdDur'))
        await cp.reload(); await W(3500); await cp.click('.tabs [data-tab="tanda"]'); await W(400); await cp.click('[data-tdprof="ini"]'); await W(400)
        ok('Al recargar: 2 min 30 s', await E(f"[TT.blocks[{j}].mins, TT.blocks[{j}].sg, TND_secs(TT.blocks[{j}])]")==[2,30,150])
        await E("localStorage.setItem('pva2_diseno', JSON.stringify({d:'consola'}))"); await cp.reload(); await W(3500); await E("PVA_UI.estado.tdProf='ini'"); await W(600)
        mini=await E("[...document.querySelectorAll('.dz-tl')].map(e=>e.textContent).join(' | ')")
        ok('La miniatura (diseño Consola) muestra el mismo tiempo', '2:30' in mini and '5:00' not in mini, mini)
        ok('Sin errores en las páginas', not ERRS, ERRS[:3])
        await b.close()
    print(f'\nRESUMEN cuenta: ok={sum(RES)} falla={len(RES)-sum(RES)}')
asyncio.run(main())
