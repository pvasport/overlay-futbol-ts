"""Tanda: música sin cortes al cambiar de bloque, campeón automático (marcador + penales), penales en el resultado final y resumen de cada bloque."""
import asyncio, json
src = open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src = src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])', '    except Exception as e: ERRS.append("DELIVER " + str(e)[:200])')
ERRS = []; exec(src)
from playwright.async_api import async_playwright
U = 'http://localhost:8766'; RES = []
def ok(n, c, x=''):
    RES.append(bool(c)); print(('OK   ' if c else 'FALLA') + ' ' + n + (('  -> ' + str(x)[:300]) if x else ''), flush=True)

SET = "(o=>{const S=__S(); if('s1' in o) S.team1.score=o.s1; if('s2' in o) S.team2.score=o.s2; if(o.p1) S.pens.t1=o.p1; if(o.p2) S.pens.t2=o.p2; if(o.show) Object.assign(S.show,o.show); __commit();})"

async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
        A = await br.new_context(viewport={'width': 1400, 'height': 1400}); await setup(A)
        await A.add_init_script("try{localStorage.setItem('pva2_ui_v1',JSON.stringify({tab:'tanda',secs:{}}))}catch(e){}")
        B = await br.new_context(viewport={'width': 1920, 'height': 1080}); await setup(B)
        ov = await B.new_page(); ov.on('pageerror', lambda e: ERRS.append('OV ' + str(e)))
        await ov.goto(U + '/overlay.html?sala=tfx01')
        cp = await A.new_page(); cp.on('pageerror', lambda e: ERRS.append('CP ' + str(e)))
        await cp.goto(U + '/control.html?sala=tfx01&tdlegacy&debug'); await cp.wait_for_timeout(3500)
        W = cp.wait_for_timeout; OV = ov.evaluate
        await ov.wait_for_function('MUS.ready === 7', timeout=30000)

        # ── 1. música: avanzar / retroceder bloques no la corta ──
        await cp.click('[data-tdprof="ent"]'); await cp.click('[data-tdmode="manual"]'); await W(300)
        await cp.click('#tdPw'); await ov.wait_for_function('MUS.playing', timeout=20000); await W(2500)
        m0 = await cp.evaluate('JSON.parse(JSON.stringify(__S().music))'); run0 = await cp.evaluate('__S().tanda.run')
        p0 = await OV('MUS.position()')
        lv = []; pl = []
        for sel in ['#tdNext', '#tdNext', '#tdPrev', '#tdNext', '#tdNext']:
            await cp.click(sel)
            for k in range(6): await ov.wait_for_timeout(150); lv.append(await OV('MUS.tandaLevel')); pl.append(await OV('MUS.playing'))
        await cp.click('#tdList .bl:nth-child(5) .nm'); await ov.wait_for_timeout(900); lv.append(await OV('MUS.tandaLevel'))
        await cp.click('[data-tdmode="auto"]'); await ov.wait_for_timeout(900); lv.append(await OV('MUS.tandaLevel'))
        await cp.click('[data-tdmode="manual"]'); await ov.wait_for_timeout(900); lv.append(await OV('MUS.tandaLevel'))
        await W(2500)
        m1 = await cp.evaluate('JSON.parse(JSON.stringify(__S().music))'); p1 = await OV('MUS.position()')
        ok('Avanzar/retroceder bloques: el volumen de la tanda no baja nunca', min(lv) == 1, lv)
        ok('La música sigue sonando en OBS en todo momento', all(pl) and await OV('MUS.playing') and await OV('MUS.rms()') > 0.005)
        ok('No se reinicia ni cambia de tema (misma orden, sigue avanzando)', m1['seq'] == m0['seq'] and m1['track'] == m0['track'] and m1['on'] and p1 > p0 + 5, f'{p0:.1f}s → {p1:.1f}s, seq {m0["seq"]}→{m1["seq"]}')
        ok('La tanda en curso conserva su identidad (run) y la música sigue ligada a ella', await cp.evaluate('__S().tanda.run') == run0 == m1['byTanda'])
        await cp.click('#tdPw'); await W(6000)
        ok('Al apagar la tanda la música sí se desvanece y se apaga', not await cp.evaluate('__S().music.on') and not await OV('MUS.playing'))
        await cp.click('#tdPw'); await ov.wait_for_function('MUS.playing', timeout=20000); await W(500)
        ok('Al volver a encenderla es una tanda nueva y la música vuelve a entrar', await cp.evaluate('__S().tanda.run') != run0 and await cp.evaluate('__S().music.byTanda') == await cp.evaluate('__S().tanda.run'))
        await cp.click('#tdPw'); await W(800)
        # tanda apagada → tocar un bloque la enciende como tanda nueva
        await cp.click('#tdList .bl:nth-child(2) .nm'); await W(400)
        r2 = await cp.evaluate('__S().tanda'); ok('Tocar un bloque con la tanda apagada inicia una tanda nueva', r2['on'] and r2['run'] == r2['at'])
        await cp.click('#tdPw'); await W(500)
        await cp.evaluate("(()=>{const m=__S().music; m.on=false; m.byTanda=0; __commit();})()"); await W(500)

        # ── 4. resumen de cada bloque en la lista ──
        faltan = []
        for pr in ['ini', 'ent', 'fin']:
            await cp.click(f'[data-tdprof="{pr}"]'); await W(300)
            rows = await cp.eval_on_selector_all('#tdList .bl', 'e=>e.map(r=>{const s=r.querySelector("em.sum");return [r.querySelector(".nm").firstChild.textContent, s?s.textContent:""]})')
            faltan += [f'{pr}:{r[0]}' for r in rows if not r[1].strip()]
        ok('Todos los bloques de los 3 perfiles muestran el resumen de su configuración', not faltan, faltan)
        await cp.click('[data-tdprof="ent"]'); await W(300)
        s = (await cp.eval_on_selector_all('#tdList em.sum', 'e=>e.map(x=>x.textContent).join(" | ")'))
        ok('El resumen trae los datos reales (p. ej. auspiciadores, próximos partidos, cuenta de la cortina)', 'auspiciadores:' in s and 'partidos' in s and 'cuenta 10 s' in s, s[:400])
        # editar un campo actualiza el resumen al tiro
        i = await cp.evaluate("__TT().blocks.findIndex(b=>b.type==='open')")
        await cp.click(f'#tdList .bl:nth-child({i+1}) .ed'); await W(300)
        await cp.fill('#tdFields input[data-tdp="title"]', 'PRUEBA RESUMEN'); await W(500)
        await cp.click('[data-tds="ctl"]'); await W(300)
        ok('Al editar un campo, el resumen de la lista se actualiza', 'PRUEBA RESUMEN' in await cp.inner_text(f'#tdList .bl:nth-child({i+1}) em.sum'))
        await cp.screenshot(path='/tmp/ov/fx_lista.png', clip={'x': 0, 'y': 0, 'width': 1400, 'height': 1400})

        # ── 2. campeón automático ──
        await cp.click('[data-tdprof="fin"]'); await W(300)
        ci = await cp.evaluate("__TT().blocks.findIndex(b=>b.type==='champ')")
        n1, n2 = await cp.evaluate('[__S().team1.name, __S().team2.name]')
        await cp.evaluate(SET + "({s1:1,s2:1,p1:[],p2:[]})"); await W(600)
        await cp.click(f'#tdList .bl:nth-child({ci+1}) .ed'); await W(300)
        h = await cp.inner_text('#tdChampHint'); w = await cp.evaluate("document.querySelector('#tdChampHint').classList.contains('warn')")
        ok('Empate sin penales: el panel avisa que aún no hay campeón', w and 'sin ganador' in h, h)
        await cp.click('#tdView'); await ov.wait_for_timeout(2500)
        ok('…y OBS no muestra un campeón equivocado', await OV("document.querySelector('#champ').innerHTML.trim()==='' || document.querySelector('#champ').classList.contains('hidden') || !document.querySelector('#champ .rib')"))
        await cp.evaluate(SET + "({p1:['g','g','g','m'],p2:['g','m','m']})"); await ov.wait_for_timeout(2500)
        h = await cp.inner_text('#tdChampHint')
        ok('Empate 1-1 y penales 3-1: el panel dice quién es el campeón', n1 in h and 'PENALES 3 - 1' in h and not await cp.evaluate("document.querySelector('#tdChampHint').classList.contains('warn')"), h)
        ci_ = await OV("(()=>{const b=document.querySelector('#champ .cinfo b'), s=document.querySelector('#champ .cinfo small'); return b&&[b.textContent, s?s.textContent:'']})()")
        ok('OBS muestra la cinta de campeón con el nombre del ganador por penales', ci_ and ci_[0] == n1 and 'PENALES 3 - 1' in ci_[1], ci_)
        await ov.wait_for_timeout(1500); await ov.screenshot(path='/tmp/ov/fx_champ.png')
        await cp.evaluate(SET + "({p1:['g','m','m','m'],p2:['g','g','g']})"); await ov.wait_for_timeout(2500)
        ci_ = await OV("(()=>{const b=document.querySelector('#champ .cinfo b'); return b&&b.textContent})()")
        ok('Si cambian los penales con el bloque al aire, el campeón se actualiza solo', ci_ == n2, ci_)
        await cp.evaluate(SET + "({s1:3,s2:1})"); await ov.wait_for_timeout(2500)
        ci_ = await OV("(()=>{const b=document.querySelector('#champ .cinfo b'), s=document.querySelector('#champ .cinfo small'); return b&&[b.textContent, s?s.textContent:'']})()")
        ok('Sin empate gana el del marcador y no se mencionan penales', ci_ and ci_[0] == n1 and 'PENALES' not in ci_[1], ci_)
        lst = await cp.inner_text(f'#tdList .bl:nth-child({ci+1}) em.sum') if await cp.locator('#tdList').is_visible() else ''
        await cp.select_option('#tdFields select[data-tdp="info"]', 'name'); await ov.wait_for_timeout(2500)
        ok('Opción "Solo el nombre": sin línea de resultado', await OV("!!document.querySelector('#champ .cinfo b') && !document.querySelector('#champ .cinfo small')"))
        await cp.select_option('#tdFields select[data-tdp="info"]', 'none'); await ov.wait_for_timeout(2500)
        ok('Opción "Nada": solo la cinta', await OV("!!document.querySelector('#champ .rib') && !document.querySelector('#champ .cinfo')"))
        await cp.select_option('#tdFields select[data-tdp="info"]', 'full'); await W(300)
        await cp.select_option('#tdFields select[data-tdp="team"]', '2'); await W(400)
        ok('Elegido a mano: el panel lo indica', n2 in await cp.inner_text('#tdChampHint') and 'a mano' in await cp.inner_text('#tdChampHint'))
        await cp.select_option('#tdFields select[data-tdp="team"]', 'auto'); await W(300)
        await cp.click('[data-tds="ctl"]'); await W(300); await cp.click('#tdPw'); await W(1500)
        ok('Al salir del bloque Campeón, la cinta se oculta', await OV("!document.querySelector('#champ .rib') || document.querySelector('#champ').classList.contains('out')"))

        # ── 3. penales en el resultado final ──
        await cp.evaluate(SET + "({s1:2,s2:2,p1:['g','g','g','g','g'],p2:['g','g','g','g','m'],show:{result:true,half:false}})"); await ov.wait_for_timeout(1500)
        rp = await OV("(()=>{const e=document.querySelector('#resPen'); return [e.textContent, getComputedStyle(e).display]})()")
        ok('Resultado final con empate y penales: muestra "PENALES 5 - 4" junto al marcador', rp[0] == 'PENALES 5 - 4' and rp[1] != 'none', rp)
        await ov.wait_for_timeout(1200); await ov.screenshot(path='/tmp/ov/fx_result.png')
        await cp.evaluate(SET + "({s1:3})"); await ov.wait_for_timeout(1000)
        rp = await OV("getComputedStyle(document.querySelector('#resPen')).display")
        ok('Si no es empate, no aparecen los penales', rp == 'none', rp)
        await cp.evaluate(SET + "({s1:2,show:{result:false,half:true}})"); await ov.wait_for_timeout(1000)
        ok('En la tarjeta de entretiempo no se muestran penales', await OV("getComputedStyle(document.querySelector('#resPen')).display") == 'none')
        await cp.evaluate(SET + "({show:{result:false,half:false}})"); await W(600)
        # bloque "Final del partido" y "Resumen" de la tanda
        ft = await cp.evaluate("(()=>{const S=__S(); const b=TND_block('fulltime'), r=TND_block('res'); const a=TND_render(b,S,{}), c=TND_render(r,S,{}); S.team1.score=3; const d=TND_render(b,S,{}), e=TND_render(r,S,{}); S.team1.score=2; return [/Penales: 5 - 4/.test(a), /Penales 5 - 4/.test(c), /Penales/.test(d), /Penales/.test(e), /tm win/.test(a)]})()")
        ok('Tanda "Final del partido" y "Resumen": penales solo si hay empate, y marca al ganador', ft == [True, True, False, False, True], ft)

        E = [e for e in ERRS if not e.startswith('DELIVER')]
        ok('Sin errores de JavaScript', not E, E[:3])
        await br.close()
    print('TOTAL', sum(RES), '/', len(RES))
asyncio.run(main())
