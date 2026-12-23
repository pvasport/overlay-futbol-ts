"""Tanda: con la tanda apagada, tocar un bloque solo lo muestra en la Pre-visualización (nunca en OBS)."""
import asyncio
src = open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src = src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])', '    except Exception as e: ERRS.append("DELIVER " + str(e)[:200])')
ERRS = []; exec(src)
from playwright.async_api import async_playwright
U = 'http://localhost:8766'; RES = []
def ok(n, c, x=''):
    RES.append(bool(c)); print(('OK   ' if c else 'FALLA') + ' ' + n + (('  -> ' + str(x)[:300]) if x else ''), flush=True)

ONBLK = "(()=>{const e=document.querySelector('#tblocks .blk.on'); return e ? [...e.classList].find(c=>c.startsWith('k-')) : ''})()"

async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        A = await br.new_context(viewport={'width': 1600, 'height': 1300}); await setup(A)
        await A.add_init_script("try{localStorage.setItem('pva2_ui_v1',JSON.stringify({tab:'tanda',secs:{}}))}catch(e){}")
        B = await br.new_context(viewport={'width': 1920, 'height': 1080}); await setup(B)
        ov = await B.new_page(); ov.on('pageerror', lambda e: ERRS.append('OV ' + str(e)))
        await ov.goto(U + '/overlay.html?sala=rev01')
        cp = await A.new_page(); cp.on('pageerror', lambda e: ERRS.append('CP ' + str(e)))
        await cp.goto(U + '/control.html?sala=rev01&debug'); await cp.wait_for_timeout(3500)
        W = cp.wait_for_timeout
        f2 = cp.frame_locator('#pvf2'); f1 = cp.frame_locator('#pvf')
        F2 = lambda js: cp.evaluate("(js)=>document.getElementById('pvf2').contentWindow.eval(js)", js)
        F1 = lambda js: cp.evaluate("(js)=>document.getElementById('pvf').contentWindow.eval(js)", js)

        for pr in ['ini', 'ent', 'fin']:
            await cp.click(f'[data-tdprof="{pr}"]'); await W(300)
            ty = await cp.evaluate("__TT().blocks[1].type")
            await cp.click('#tdList .bl:nth-child(2) .nm'); await W(2500)
            st = await cp.evaluate('__S().tanda')
            ok(f'{pr}: tocar un bloque con la tanda apagada NO la enciende', not st['on'])
            ok(f'{pr}: OBS no muestra el bloque', await ov.evaluate(ONBLK) == '' and 'off' in (await ov.get_attribute('#tanda', 'class') or ''))
            ok(f'{pr}: la vista previa en vivo tampoco', await F1(ONBLK) == '')
            ok(f'{pr}: la Pre-visualización sí lo muestra', await F2(ONBLK) == 'k-' + ty, await F2(ONBLK))
            ok(f'{pr}: el bloque queda marcado "en revisión"', await cp.evaluate("document.querySelector('#tdList .bl:nth-child(2)').classList.contains('rev')"))
        ok('Aviso debajo de la VISTA PREVIA (no encima): no sale al aire', 'no sale al aire' in await cp.inner_text('.pvrev') and await cp.locator('#pvwTag').count() == 0)
        # siguiente / anterior recorren la revisión sin salir al aire
        ty3 = await cp.evaluate("(()=>{const T=__TT(); const en=T.blocks.map((b,i)=>b.on?i:-1).filter(i=>i>=0); return T.blocks[en[en.indexOf(1)+1]].type})()")
        await cp.click('#tdNext'); await W(2500)
        ok('Siguiente (apagada): avanza solo en la Pre-visualización', await F2(ONBLK) == 'k-' + ty3 and await ov.evaluate(ONBLK) == '' and not (await cp.evaluate('__S().tanda'))['on'], await F2(ONBLK))
        # editor: el botón dice "Revisar"
        await cp.click('#tdList .bl:nth-child(3) .ed'); await W(300)
        ok('Editor (apagada): el botón dice "Revisar en Pre-visualización"', 'Revisar' in await cp.inner_text('#tdView'))
        await cp.click('#tdView'); await W(1500)
        ok('…y revisa sin salir al aire', not (await cp.evaluate('__S().tanda'))['on'] and await ov.evaluate(ONBLK) == '')
        await cp.click('[data-tds="ctl"]'); await W(200)
        # cerrar la revisión
        await cp.click('#tdRevX'); await W(2000)
        ok('Cerrar revisión: la Pre-visualización vuelve a lo que está al aire', await F2(ONBLK) == '' and await cp.locator('.pvrev').count() == 0)
        ok('…y se quita la marca de la lista', await cp.locator('#tdList .bl.rev').count() == 0)
        # encender: recién ahí sale al aire
        await cp.click('#tdList .bl:nth-child(3) .nm'); await W(800)
        await cp.click('#tdPw'); await W(3000)
        ok('Encender la tanda: recién ahí sale al aire en OBS', (await cp.evaluate('__S().tanda'))['on'] and await ov.evaluate(ONBLK) != '')
        ok('Al encender se termina la revisión', await cp.locator('#tdList .bl.rev').count() == 0 and await cp.locator('.pvrev').count() == 0)
        ok('Editor (encendida): el botón vuelve a "Poner al aire"', 'Poner al aire' in await cp.inner_text('#tdView'))
        ty4 = await cp.evaluate("__TT().blocks[3].type")
        await cp.click('#tdList .bl:nth-child(4) .nm'); await ov.wait_for_timeout(2500)
        ok('Con la tanda encendida, tocar un bloque sí lo pone al aire', await ov.evaluate(ONBLK) == 'k-' + ty4, await ov.evaluate(ONBLK))
        # otro perfil mientras uno está al aire: solo revisión
        cur = (await cp.evaluate('__S().tanda'))['prof']
        otro = 'ini' if cur != 'ini' else 'ent'
        await cp.click(f'[data-tdprof="{otro}"]'); await W(300)
        await cp.click('#tdList .bl:nth-child(2) .nm'); await ov.wait_for_timeout(2000)
        st = await cp.evaluate('__S().tanda')
        ok('Con otro perfil al aire, tocar un bloque de este perfil es solo revisión', st['prof'] == cur and st['on'] and await ov.evaluate(ONBLK) == 'k-' + ty4)
        await cp.click(f'[data-tdprof="{cur}"]'); await W(300)
        await cp.click('#tdPw'); await W(1500)
        ok('Apagar la tanda funciona igual', not (await cp.evaluate('__S().tanda'))['on'])
        E = [e for e in ERRS if not e.startswith('DELIVER')]
        ok('Sin errores de JavaScript', not E, E[:3])
        await br.close()
    print('TOTAL', sum(RES), '/', len(RES))
asyncio.run(main())
