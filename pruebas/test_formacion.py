"""Pestaña Formación (antes Comentarista): vista Prepartido (plantel, once, suplentes, fotos; ya no está en Pre-Live)
y vista En vivo (cancha del comentarista + goleadores). Los goleadores son los mismos de la pestaña En vivo: ¡GOL!
crea la línea en las dos y lo escrito en una se ve en la otra. El selector de partido permite preparar otro partido."""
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
        A=await b.new_context(viewport={'width':1400,'height':1800}); await setup(A)
        B=await b.new_context(viewport={'width':1920,'height':1080}); await setup(B)
        ov=await B.new_page(); ov.on('pageerror',lambda e:ERRS.append('OV '+str(e))); await ov.goto(U+'/overlay.html?sala=fm01&debug')
        cp=await A.new_page(); cp.on('pageerror',lambda e:ERRS.append('CP '+str(e))); await cp.goto(U+'/control.html?sala=fm01&nolock&debug'); await cp.wait_for_timeout(3000)
        E=cp.evaluate; W=cp.wait_for_timeout
        tab=lambda k: cp.click(f'.tabs [data-tab="{k}"]')
        await tab('pre'); await W(300)
        ok('Pre-Live ya no tiene Formaciones', await cp.locator('[data-panel="pre"] [data-sec="formaciones"]').count()==0 and await cp.locator('#ro1').count()==0)
        await tab('com'); await W(300)
        ok('Formación parte en la vista En vivo (cancha y goleadores)', await cp.is_visible('[data-sec="comentarista"]') and await cp.locator('#fgList1').count()==1 and await cp.is_visible('[data-gadd="1"] >> nth=-1') and await cp.locator('#ro1').count()==0)
        await cp.click('[data-fmv="pre"]'); await W(300)
        ok('Prepartido: plantel, once y suplentes', await cp.is_visible('#ro1') and await cp.is_visible('#xi1') and await cp.locator('[data-sec="comentarista"]').count()==0)
        await cp.fill('#ro1', '1 cristóbal muñoz\n10 agustín reyes\nsuplentes\n12 pedro díaz'); await cp.press('#ro1','Tab'); await W(400)
        ok('Prepartido: el plantel queda en el partido activo', 'CRISTÓBAL MUÑOZ' in (await E("__S().team1.roster")))
        sel=cp.locator('#xi1 .xr select').nth(0); await sel.select_option(await sel.evaluate('e=>[...e.options].find(o=>o.textContent.includes("CRISTÓBAL")).value')); await W(300)
        ok('Prepartido: el once titular se guarda', 'CRISTÓBAL' in str(await E("JSON.stringify(__S().team1.xi)")))
        await cp.reload(); await cp.wait_for_timeout(2500)
        ok('Se recuerda la vista elegida (Prepartido)', await cp.is_visible('#ro1'))
        await cp.click('[data-fmv="vivo"]'); await W(300)
        # goleadores sincronizados
        await tab('live'); await W(300)
        n0=await cp.locator('#gList1 .gr').count()
        await cp.click('[data-goal="1"]'); await W(700)
        await tab('com'); await W(300)
        ok('¡GOL! en En vivo crea la línea también en Formación', await cp.locator('#fgList1 .gr').count()==n0+1, n0)
        await cp.locator('#fgList1 .gr input').nth(1).fill('10 AGUSTÍN REYES'); await W(600)
        await tab('live'); await W(300)
        ok('Lo escrito en Formación se ve en En vivo', await cp.locator('#gList1 .gr input').nth(1).input_value()=='10 AGUSTÍN REYES')
        await cp.click('[data-gadd="2"]'); await W(400)
        await tab('com'); await W(300)
        ok('"+ Agregar gol" en En vivo también aparece en Formación', await cp.locator('#fgList2 .gr').count()==1)
        ok('Cancha del comentarista con el jugador del once', 'CRISTÓBAL' in await cp.inner_text('[data-sec="comentarista"]'))
        # otro partido: el selector permite prepararlo
        await E("document.getElementById('ptNuevo')?.click()"); await W(600)
        if await E("__S().partidos.length")<2: await tab('pre'); await W(200); await cp.click('#ptNuevo'); await W(600)
        await tab('com'); await W(200); await cp.click('[data-fmv="pre"]'); await W(300)
        c=await cp.locator('#fmPt option').count(); ok('Con dos partidos aparece el selector de partido', c>=2 and c==await E("__S().partidos.length"), c)
        act=await E("__S().partidoActivo"); otro=await E("__S().partidos.find(p=>p.id!==__S().partidoActivo).id")
        await cp.select_option('#fmPt', otro); await W(400)
        await cp.fill('#ro1', '7 jugador otro'); await cp.press('#ro1','Tab'); await W(500)
        ok('Editar otro partido no toca el activo', 'JUGADOR OTRO' not in (await E("__S().team1.roster")) and 'CRISTÓBAL' in (await E("__S().team1.roster")))
        await cp.select_option('#fmPt', act); await W(300)
        ok('Volver al activo muestra su plantel', 'CRISTÓBAL' in await cp.input_value('#ro1'))
        await cp.select_option('#fmPt', otro); await W(300)
        ok('…y el otro partido guardó el suyo', 'JUGADOR OTRO' in await cp.input_value('#ro1'))
        ok('Sin errores de JavaScript', not ERRS, ERRS[:3])
        await b.close()
    print(f'RESUMEN formacion: ok={sum(RES)} falla={len(RES)-sum(RES)}')
asyncio.run(main())
