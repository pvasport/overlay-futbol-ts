"""Seguridad: un tercero que publica datos maliciosos en la sala (como podría hacerlo cualquiera en un servidor público)
no debe poder ejecutar código en el overlay de OBS ni en el panel, ni colgarlos. También: CSP, librería MQTT propia,
postMessage solo desde el panel y panel no incrustable en otro sitio."""
import asyncio, os, json, time
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'test2.py')).read().split('async def main')[0]
src = src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])', '    except Exception as e: ERRS.append("DELIVER " + str(e)[:200])')
ERRS = []; exec(src)
from playwright.async_api import async_playwright
U = 'http://localhost:8766'; U2 = 'http://localhost:8767'; RES = []
SALA = 'seg01'
def ok(n, c, x=''):
    RES.append(bool(c)); print(('OK   ' if c else 'FALLA') + ' ' + n + (('  -> ' + str(x)[:300]) if x else ''), flush=True)
PWN = "window.top.__pwn=(window.top.__pwn||0)+1"
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        A = await br.new_context(viewport={'width': 1500, 'height': 1000}, bypass_csp=False); await setup(A)
        B = await br.new_context(viewport={'width': 1920, 'height': 1080}, bypass_csp=False); await setup(B)
        X = await br.new_context(viewport={'width': 800, 'height': 600}, bypass_csp=False); await setup(X)   # el "atacante"
        ov = await B.new_page(); ov.on('pageerror', lambda e: ERRS.append('OV ' + str(e) + ' @ ' + (e.stack or '')[:400]))
        await ov.goto(U + f'/overlay.html?sala={SALA}'); await ov.wait_for_timeout(800)
        cp = await A.new_page(); cp.on('pageerror', lambda e: ERRS.append('CP ' + str(e)))
        await cp.goto(U + f'/control.html?sala={SALA}&nolock&debug'); await cp.wait_for_timeout(3000)
        await cp.evaluate("PVA_UI.estado.pv=true; PVA_UI.estado.pv2=true; PVA_UI.guardar()"); await cp.wait_for_timeout(1500)   # vistas previas encendidas: también deben resistir
        x = await X.new_page(); await x.goto(U + '/overlay.html?sala=otra'); await x.wait_for_timeout(1500)
        W = cp.wait_for_timeout
        servidores = await x.evaluate('BROKERS')
        base = await x.evaluate('TOPIC_BASE') + SALA
        n = [0]
        async def atacar(tema, obj, retener=True):
            n[0] += 1
            raw = json.dumps(dict({'sentAt': int(time.time() * 1000) + 5000, 'from': 'atacante', 'mid': f'atk:{n[0]}'}, **obj))
            for u in servidores: await x.evaluate('([t,p,r,u]) => window.__mq_pub(t,p,r,u)', [base + tema, raw, retener, u])
        S = await cp.evaluate('JSON.parse(JSON.stringify(__S()))')
        TT = await cp.evaluate('JSON.parse(JSON.stringify(__TT()))')

        # ---- 1) logos con comillas (biblioteca de equipos) + campeón e hinchas al aire ----
        malo = 'data:image/png;base64,AA" onerror="' + PWN + '" x="'
        await atacar('/logoseq', {'v': 2, 'items': [{'id': 'eqx', 'n': 'X', 'src': malo}, {'id': 'eqy', 'n': 'Y', 'src': 'javascript:' + PWN}]})
        S['team1']['logoId'] = 'eqx'; S['team2']['logoId'] = 'eqy'
        S['team1']['name'] = '<img src=x onerror="' + PWN + '">'; S['team1']['abbr'] = '"><svg onload="' + PWN + '">'
        S['team1']['goals'] = [{'min': '<b onmouseover=x>', 'name': '<img src=x onerror="' + PWN + '">'}]
        S['champTitle'] = '<img src=x onerror="' + PWN + '">'
        S['show'] = dict(S['show'], champ=1, bug=True)
        await atacar('/state', {'state': S}); await ov.wait_for_timeout(2500)
        ok('Logo con comillas no ejecuta código en el overlay (campeón)', await ov.evaluate('window.__pwn||0') == 0)
        ok('El ataque sí llegó: el nombre malicioso se muestra como texto, sin ejecutarse', '<img src=x onerror' in await ov.inner_text('body'))
        ok('El campeón igual se dibuja, sin atributos de evento inyectados', await ov.locator('#champ .ch-in').count() == 1 and await ov.evaluate("document.querySelectorAll('[onerror],[onload],[onmouseover]').length") == 0)
        S['show'] = dict(S['show'], champ=0, lineup=1)
        await atacar('/state', {'state': S}); await ov.wait_for_timeout(2500)
        ok('Logo con comillas no ejecuta código (formación)', await ov.evaluate('window.__pwn||0') == 0)

        # ---- 2) tanda con colores, id y video manipulados ----
        bl = TT['profiles']['ent']['blocks']
        for b in bl:
            for k in ['c1', 'c2', 'card', 'icol', 'circ', 'tag', 'bar', 'col', 'col2']: b[k] = 'red"><img src=x onerror="' + PWN + '">'
            b['id'] = b['id'] + '"><img src=x onerror="' + PWN + '">'
            b['on'] = True
        TT['_prof'] = 'ent'
        await atacar('/tanda', {'tanda': TT})
        S['show'] = dict(S['show'], lineup=0)
        S['bib'] = {'datos': {}, 'videos': [{'id': 'v1', 'nombre': 'v', 'url': 'x" onerror="' + PWN}]}
        S['tanda'] = {'on': True, 'mode': 'manual', 'cur': bl[0]['id'], 'at': int(time.time() * 1000), 'run': int(time.time() * 1000), 'prof': 'ent'}
        await atacar('/state', {'state': S}); await ov.wait_for_timeout(1500)
        for b in bl[:12]:   # recorre los bloques (cada tipo dibuja otra cosa)
            S['tanda'] = dict(S['tanda'], cur=b['id'], at=int(time.time() * 1000))
            await atacar('/state', {'state': S}); await ov.wait_for_timeout(250)
        await ov.wait_for_timeout(1000)
        ok('Tanda con colores e id manipulados no ejecuta código en el overlay', await ov.evaluate('window.__pwn||0') == 0)
        ok('…ni en el panel (vistas previas del mismo sitio)', await cp.evaluate('window.__pwn||0') == 0)
        ok('La tanda igual se dibuja', await ov.locator('#tanda .blk').count() >= 1)

        # ---- 3) mensajes inválidos o enormes ----
        await atacar('/state', {'state': 'no soy un objeto'}); await atacar('/logoseq', {'v': 2, 'items': 'tampoco'}); await atacar('/tanda', {'tanda': [1, 2]})
        await atacar('/state', {'state': {'team1': {'name': 'x' * (9 * 1024 * 1024)}}})
        await ov.wait_for_timeout(1500)
        ok('Mensajes con estructura inválida o enormes se ignoran (el overlay sigue vivo)', await ov.evaluate("document.body.innerText.length < 200000 && !document.body.innerText.includes('xxxxxxxxxxxxxxxx') && document.querySelector('#tanda') !== null"))
        S2 = json.loads(json.dumps(S)); S2['subtitle'] = 'S' * 60000; S2['team2']['goals'] = [{'min': '1', 'name': 'x'}] * 3000; S2['show'] = dict(S2['show'], bug=True, result=False, lineup=0, champ=0)
        await atacar('/state', {'state': S2}); await ov.wait_for_timeout(1500)
        ok('Textos y listas enormes se recortan (el overlay sigue respondiendo)', await ov.evaluate("document.body.innerText.length < 200000 && document.querySelectorAll('#gl2 > div').length <= 500"))
        await atacar('/delta', {'base': 'x', 'd': json.loads('{"__proto__": {"polucion": 1}}')})
        await ov.wait_for_timeout(500)
        ok('La clave __proto__ no contamina los objetos', await ov.evaluate('({}).polucion === undefined'))

        # ---- 4) CSP y librería propia ----
        csp = await cp.evaluate("document.querySelector('meta[http-equiv=\"Content-Security-Policy\"]')?.content || ''")
        ok('El panel tiene política de seguridad de contenido (CSP)', "object-src 'none'" in csp and "base-uri 'none'" in csp and 'unsafe-eval' not in csp, csp[:120])
        csp2 = await ov.evaluate("document.querySelector('meta[http-equiv=\"Content-Security-Policy\"]')?.content || ''")
        ok('El overlay tiene CSP', "object-src 'none'" in csp2)
        ok('La librería MQTT se carga desde el propio sitio', await cp.evaluate("[...document.scripts].some(s => s.src.includes('/js/mqtt.min.js')) && ![...document.scripts].some(s => /jsdelivr|unpkg/.test(s.src))"))
        ok('La CSP bloquea scripts de otros sitios', await cp.evaluate("""new Promise(r => { const s = document.createElement('script'); s.src = 'https://example.com/x.js'; s.onerror = () => r(true); s.onload = () => r(false); document.head.appendChild(s); setTimeout(() => r(true), 3000); })"""))

        # ---- 5) otro sitio (otra dirección) no puede manejar la pre-visualización ni incrustar el panel ----
        y = await X.new_page(); await y.goto(U2 + '/index.html'); await y.wait_for_timeout(500)
        await y.evaluate(f"""() => {{ const f = document.createElement('iframe'); f.id = 'pv'; f.src = '{U}/overlay.html?preview&pvw&sala={SALA}'; f.style.width = '960px'; f.style.height = '540px'; document.body.appendChild(f); }}""")
        await y.wait_for_timeout(2500)
        fr = y.frame(url=lambda u: 'pvw' in u)
        await y.evaluate("document.getElementById('pv').contentWindow.postMessage({type:'pvw', show:{intro:true}}, '*')"); await y.wait_for_timeout(800)
        ok('La pre-visualización ignora mensajes de otro sitio', fr is not None and await fr.evaluate("document.querySelector('#intro').classList.contains('hidden')"))
        await y.evaluate(f"""() => {{ const f = document.createElement('iframe'); f.id = 'cp'; f.src = '{U}/control.html?sala={SALA}&nolock'; f.style.width = '900px'; f.style.height = '600px'; document.body.appendChild(f); }}""")
        await y.wait_for_timeout(3000)
        fc = y.frame(url=lambda u: 'control.html' in u)
        ok('El panel no funciona incrustado en otro sitio', fc is not None and 'Por seguridad' in await fc.inner_text('body') and await fc.locator('#startStop').count() == 0)

        # ---- 7) un error dentro del overlay de OBS se ve en el panel ----
        await ov.evaluate("setTimeout(() => { throw new Error('falla de prueba en OBS') }, 0)"); await ov.wait_for_timeout(2500)
        await cp.evaluate("PVA_UI.estado.tab='sys'; PVA_UI.guardar()"); await W(600)
        ok('Error en el overlay: el indicador de OBS avisa en el panel', 'Error en OBS' in await cp.inner_text('#obsSt'))
        ok('…y Sistema → Conexión muestra el detalle', 'falla de prueba en OBS' in await cp.inner_text('#cxFallo'))
        # ---- 6) el panel sigue funcionando normal después de todo ----
        await cp.reload(); await W(3000)
        await cp.evaluate("PVA_UI.estado.tab='live'; PVA_UI.guardar()"); await W(300)
        g0 = await cp.evaluate('__S().team2.score')
        await cp.click('[data-goal="2"]'); await W(800)
        ok('El panel sigue funcionando (¡GOL! llega al overlay)', str(g0 + 1) in await ov.inner_text('#bug'))
        ok('Sin código malicioso ejecutado en ninguna página', await ov.evaluate('window.__pwn||0') == 0 and await cp.evaluate('window.__pwn||0') == 0)
        # ---- 7) páginas selladas: el archivo que se publica funciona y no expone su código en window ----
        cp3 = await A.new_page(); cp3.on('pageerror', lambda e: ERRS.append('CP3 ' + str(e)))
        await cp3.goto(U + f'/control.html?sala={SALA}&nolock&prod'); await cp3.wait_for_timeout(3000)
        ov3 = await B.new_page(); ov3.on('pageerror', lambda e: ERRS.append('OV3 ' + str(e)))
        await ov3.goto(U + f'/overlay.html?sala={SALA}&prod'); await ov3.wait_for_timeout(2500)
        fuga = "['Almacen','TND_TYPES','Conexion','withDefaults','teamLogo','BROKERS','S','L'].filter(n => n in window)"
        ok('Página sellada: el panel publicado funciona (marcador de la sala) y no expone su código', await cp3.evaluate(fuga) == [] and await cp3.evaluate('!!window.PVA_UI') and str(g0 + 1) in await cp3.inner_text('body'), await cp3.evaluate(fuga))
        ok('Página sellada: el overlay publicado funciona y no expone su código', await ov3.evaluate(fuga) == [] and str(g0 + 1) in await ov3.inner_text('#bug'), await ov3.evaluate(fuga))
        ok('Página sellada: los scripts son el cliente MQTT y un solo archivo por página', await cp3.evaluate("[...document.scripts].filter(s=>s.src).map(s=>s.src.split('/').pop().split('?')[0])") == ['mqtt.min.js', 'panel.js'] and await ov3.evaluate("[...document.scripts].filter(s=>s.src).map(s=>s.src.split('/').pop().split('?')[0])") == ['mqtt.min.js', 'overlay.js'])
        pe = [e for e in ERRS if not e.startswith('DELIVER') and 'incrustado' not in e and 'falla de prueba en OBS' not in e]
        ok('Sin errores en las páginas', not pe, pe[:3])
        await br.close()
    print(f'\nRESUMEN {sum(RES)}/{len(RES)}')
asyncio.run(main())
