"""Once titular: elegir jugadores no mueve la página ni pierde datos; Guardar/Cargar sobre el once."""
import asyncio
src = open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src = src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])', '    except Exception as e: ERRS.append("DELIVER " + str(e)[:200])')
ERRS = []; exec(src)
from playwright.async_api import async_playwright
U = 'http://localhost:8766'; RES = []
def ok(n, c, x=''):
    RES.append(bool(c)); print(('OK   ' if c else 'FALLA') + ' ' + n + (('  -> ' + str(x)[:300]) if x else ''), flush=True)
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        A = await br.new_context(viewport={'width': 1600, 'height': 900}); await setup(A)
        await A.add_init_script("try{localStorage.setItem('pva2_ui_v1',JSON.stringify({tab:'com',fmv:'pre',secs:{holograma:false,textos:false,colores:false}}))}catch(e){}")
        cp = await A.new_page(); cp.on('pageerror', lambda e: ERRS.append('CP ' + str(e)))
        await cp.goto(U + '/control.html?sala=once01&debug'); await cp.wait_for_timeout(3000)
        W = cp.wait_for_timeout
        await cp.fill('#ro1', '\n'.join(f'{i} JUGADOR {i} - ' + ('ARQUERO' if i == 1 else 'DEFENSA' if i < 6 else 'MEDIOCAMPO' if i < 9 else 'DELANTERO') for i in range(1, 17)))
        await cp.click('#fn1'); await W(600)
        ok('Guardar / Cargar está arriba de las columnas del once de cada equipo', await cp.evaluate("""[1,2].every(n=>{const l=document.querySelector('[data-lsave="'+n+'"]').closest('.libr'), x=document.getElementById('xi'+n); return l.closest('.cc')===x.closest('.cc') && l.getBoundingClientRect().bottom <= x.getBoundingClientRect().top})"""))
        ok('Ya no hay una categoría "Biblioteca" aparte abajo', await cp.evaluate("![...document.querySelectorAll('.cats .cath')].some(h=>/^Biblioteca/.test(h.textContent))"))
        moved = []; focus_ok = True
        for k in range(10):
            sel = cp.locator('#xi1 select').nth(k)
            await sel.scroll_into_view_if_needed(); await W(150)
            await sel.focus(); y0 = await cp.evaluate('scrollY')
            await sel.select_option(index=1); await W(350)
            y1 = await cp.evaluate('scrollY')
            if abs(y1 - y0) > 1: moved.append((k, y0, y1))
            a = await cp.evaluate("(()=>{const a=document.activeElement; return a.tagName==='SELECT' && !!a.closest('#xi1')})()")
            focus_ok = focus_ok and a
        ok('Elegir jugadores en el once no mueve la página', not moved, moved)
        ok('El foco se queda en el puesto que se estaba eligiendo', focus_ok)
        xi = await cp.evaluate("JSON.stringify(__S().team1.xi)")
        ok('Los 10 puestos quedaron asignados', await cp.evaluate("Object.values(__S().team1.xi).flat().filter(x=>x.name).length") == 10, xi[:200])
        ro = await cp.input_value('#ro1')
        ok('El plantel cargado no se borra', ro.count('\n') >= 15 and 'JUGADOR 16' in ro)
        # cambiar un jugador ya asignado
        y0 = await cp.evaluate('scrollY'); sel = cp.locator('#xi1 select').nth(3); await sel.focus()
        await sel.select_option(index=2); await W(400)
        ok('Cambiar un jugador ya asignado tampoco mueve la página', abs(await cp.evaluate('scrollY') - y0) <= 1)
        ok('…y los demás puestos siguen igual', await cp.evaluate("Object.values(__S().team1.xi).flat().filter(x=>x.name).length") == 10)
        # suplentes
        await cp.click('[data-sbadd="1"]'); await W(300)
        s = cp.locator('#sb1 select').first; await s.scroll_into_view_if_needed(); await s.focus(); y0 = await cp.evaluate('scrollY')
        await s.select_option(index=1); await W(400)
        ok('Suplentes: elegir tampoco mueve la página', abs(await cp.evaluate('scrollY') - y0) <= 1 and await cp.evaluate("__S().team1.subs[0].name") != '')
        # guardar / cargar
        await cp.click('[data-lsave="1"]'); await W(500)
        await cp.evaluate("(()=>{const S=__S(); Object.values(S.team1.xi).forEach(a=>a.forEach(x=>{x.name='';x.num='';})); __commit();})()"); await W(300)
        await cp.click('[data-lload="1"]'); await W(600)
        ok('Guardar y Cargar recuperan el once', await cp.evaluate("Object.values(__S().team1.xi).flat().filter(x=>x.name).length") >= 10)
        E = [e for e in ERRS if not e.startswith('DELIVER')]
        ok('Sin errores de JavaScript', not E, E[:3])
        await br.close()
    print('TOTAL', sum(RES), '/', len(RES))
asyncio.run(main())
