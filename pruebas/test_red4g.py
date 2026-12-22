"""Redes 3G/4G (avisos livianos y audio+video juntos), modo día/noche y retiro del video ARFA Azul."""
import asyncio, os
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'test2.py')).read().split('async def main')[0]
src = src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])', '    except Exception as e: ERRS.append("DELIVER " + str(e)[:200])')
ERRS = []; exec(src)
from playwright.async_api import async_playwright
U = 'http://localhost:8767'; RES = []
def ok(n, c, x=''):
    RES.append(bool(c)); print(('OK   ' if c else 'FALLA') + ' ' + n + (('  -> ' + str(x)[:300]) if x else ''), flush=True)
ESPIA = """(()=>{ if (window.__esp) return; window.__esp=1; window.__top=[]; const o=window.__mq_deliver;
  window.__mq_deliver=(t,p,r,u)=>{ const k=t.split('/').pop(); if(k==='state'||k==='delta') window.__top.push({k, n:p.length, r, at:performance.now()}); return o(t,p,r,u); }; })()"""
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
        A = await br.new_context(viewport={'width': 1400, 'height': 1500}); await setup(A)
        B = await br.new_context(viewport={'width': 1920, 'height': 1080}); await setup(B)
        ov = await B.new_page(); ov.on('pageerror', lambda e: ERRS.append('OV ' + str(e)))
        await ov.goto(U + '/overlay.html?sala=red01'); await ov.wait_for_timeout(800)
        cp = await A.new_page(); cp.on('pageerror', lambda e: ERRS.append('CP ' + str(e)))
        await cp.goto(U + '/control.html?sala=red01&nolock&debug'); await cp.wait_for_timeout(3000)
        await ov.evaluate(ESPIA)
        # ---- avisos livianos ----
        await ov.evaluate("window.__top=[]")
        await cp.click('[data-goal="1"]'); await ov.wait_for_timeout(300)
        t1 = await ov.evaluate("window.__top.slice()")
        s1 = await ov.inner_text('#s1')
        ok('Un gol viaja como cambio liviano (/delta)', any(x['k'] == 'delta' for x in t1), t1)
        dl = [x for x in t1 if x['k'] == 'delta']
        full = await cp.evaluate("JSON.stringify({state: __S()}).length")
        ok(f'El cambio liviano pesa mucho menos que el estado completo ({dl[0]["n"] if dl else "?"} vs {full} bytes)', dl and dl[0]['n'] * 5 < full, (dl, full))
        ok('OBS aplica el gol al instante con el cambio liviano', s1 == '1', s1)
        await ov.wait_for_timeout(1500)
        t2 = await ov.evaluate("window.__top.slice()")
        ok('Un segundo después llega el estado completo (para quien se conecte tarde)', any(x['k'] == 'state' for x in t2), t2)
        # varios cambios seguidos
        await ov.evaluate("window.__top=[]")
        for _ in range(3): await cp.click('[data-goal="2"]'); await cp.wait_for_timeout(120)
        await ov.wait_for_timeout(300)
        ok('Varios cambios seguidos llegan todos (encadenados)', await ov.inner_text('#s2') == '3', await ov.inner_text('#s2'))
        await ov.wait_for_timeout(1500)
        ns = sum(1 for x in await ov.evaluate("window.__top") if x['k'] == 'state')
        ok('…y se agrupan en un solo estado completo (×3 servidores)', ns <= 3, ns)
        # quien se conecta tarde
        C = await br.new_context(viewport={'width': 1920, 'height': 1080}); await setup(C)
        ov2 = await C.new_page(); ov2.on('pageerror', lambda e: ERRS.append('OV2 ' + str(e)))
        await ov2.goto(U + '/overlay.html?sala=red01'); await ov2.wait_for_timeout(1500)
        ok('Un OBS que se conecta tarde recibe el marcador correcto', await ov2.inner_text('#s1') == '1' and await ov2.inner_text('#s2') == '3', [await ov2.inner_text('#s1'), await ov2.inner_text('#s2')])
        # dos paneles
        E2 = await br.new_context(viewport={'width': 1400, 'height': 1500}); await setup(E2)   # otro dispositivo
        cp2 = await E2.new_page(); cp2.on('pageerror', lambda e: ERRS.append('CP2 ' + str(e)))
        await cp2.goto(U + '/control.html?sala=red01&nolock&debug'); await cp2.wait_for_timeout(2500)
        await cp.click('[data-goal="1"]'); await cp.wait_for_timeout(500)
        await ov.evaluate("window.__top=[]")
        await cp2.click('[data-goal="1"]'); await ov.wait_for_timeout(350)
        ok('Con dos paneles, el cambio del segundo también llega liviano y al instante', await ov.inner_text('#s1') == '3' and any(x['k'] == 'delta' for x in await ov.evaluate("window.__top")), [await ov.inner_text('#s1'), await ov.evaluate("window.__top")])
        ok('Ambos paneles quedan iguales', await cp.evaluate("__S().team1.score") == 3 and await cp2.evaluate("__S().team1.score") == 3)
        await cp2.close()
        # al cerrar el panel el estado completo queda guardado
        await cp.click('[data-goal="2"]'); await cp.wait_for_timeout(150)
        D = await br.new_context(); await setup(D)
        await cp.evaluate("dispatchEvent(new Event('pagehide'))"); await cp.wait_for_timeout(300)
        ov3 = await D.new_page(); await ov3.goto(U + '/overlay.html?sala=red01'); await ov3.wait_for_timeout(1200)
        ok('Al cerrar el panel se guarda el estado completo enseguida', await ov3.inner_text('#s2') == '4', await ov3.inner_text('#s2'))
        # ---- audio y video juntos ----
        await ov.wait_for_function("MUS.ready === 7", timeout=60000)
        await cp.click('.tabs [data-tab="tanda"]') if await cp.locator('.tabs [data-tab="tanda"]').count() else None
        await cp.click('#tdPw'); await ov.wait_for_timeout(3500)
        st = await ov.evaluate("({tanda: !document.getElementById('tanda').classList.contains('off'), mus: MUS.status.state, playing: MUS.playing})")
        ok('Tanda con música: entran juntas (sin bloquearse)', st['tanda'] and st['playing'], st)
        ok('La espera de la música existe y no queda pegada', await ov.evaluate("typeof tEsperaMusica==='function' && tEsperaMusica()===false"))
        await cp.click('#tdPw'); await cp.wait_for_timeout(500)
        # ---- modo día / noche ----
        ok('Modo noche por omisión', await cp.evaluate("document.documentElement.dataset.tema===undefined") and await cp.inner_text('#temaBtn') == '🌙')
        await cp.click('#temaBtn'); await cp.wait_for_timeout(200)
        ok('El botón cambia a modo día', await cp.evaluate("document.documentElement.dataset.tema==='dia'") and await cp.inner_text('#temaBtn') == '☀️')
        bg = await cp.evaluate("getComputedStyle(document.body).backgroundColor"); inp = await cp.evaluate("getComputedStyle(document.querySelector('input[type=text]')).backgroundColor")
        ok('Modo día: fondo y campos claros', bg == 'rgb(238, 242, 245)' and inp == 'rgb(255, 255, 255)', (bg, inp))
        await cp.reload(); await cp.wait_for_timeout(1500)
        ok('Modo día se recuerda al recargar', await cp.evaluate("document.documentElement.dataset.tema==='dia'"))
        ok('El modo del panel no cambia el overlay de OBS', await ov.evaluate("document.documentElement.dataset.tema===undefined"))
        await cp.click('#temaBtn'); await cp.wait_for_timeout(200)
        ok('Vuelve a modo noche', await cp.evaluate("document.documentElement.dataset.tema===undefined && localStorage.getItem('pva2_tema')==='noche'"))
        # ---- video ARFA Azul retirado ----
        r = await cp.evaluate("""(()=>{ const T=TND_fix({g:{},profiles:{ini:{stripT:'',blocks:[]},ent:{stripT:'',blocks:[{id:'x1',type:'vArfa',on:true,label:'',clip:'arfa-azul'}]},fin:{stripT:'',blocks:[]}},tpl:[]});
          return {clip:T.profiles.ent.blocks[0].clip, opts:TND_TYPES.vArfa.f[0][3].map(o=>o[0]), src:TND_clipSrc(T.profiles.ent.blocks[0])}; })()""")
        ok('ARFA Azul retirado: solo queda la versión Verde', r['opts'] == ['arfa-verde'], r)
        ok('Una tanda guardada con ARFA Azul pasa sola a la Verde', r['clip'] == 'arfa-verde' and r['src'].endswith('arfa-verde.mp4'), r)
        ok('El archivo del video Azul ya no está publicado', (await ov.evaluate("fetch('videos/clips/arfa-azul.mp4').then(r=>r.status)")) == 404)
        E = [e for e in ERRS if not e.startswith('DELIVER')]
        ok('Sin errores de JavaScript', not E, E[:3])
        await br.close()
    print('TOTAL', sum(RES), '/', len(RES))
asyncio.run(main())
