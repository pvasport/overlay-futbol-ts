"""Logos y equipos: lista global (asociaciones y clubes en el código, inmutable), Mis equipos (Recursos) y nombres fijos; migración del formato antiguo."""
import asyncio, os, json, base64
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'test2.py')).read().split('async def main')[0]
src = src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])', '    except Exception as e: ERRS.append("DELIVER " + str(e)[:200])')
ERRS = []; exec(src)
from playwright.async_api import async_playwright
U = 'http://localhost:8766'; RES = []
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
def ok(n, c, x=''):
    RES.append(bool(c)); print(('OK   ' if c else 'FALLA') + ' ' + n + (('  -> ' + str(x)[:300]) if x else ''), flush=True)
def ret(sala, tema):   # último mensaje retenido de un tema (servidor 1)
    for k, v in retained.items():
        if k.endswith(f'/{sala}{tema}'): return json.loads(v)
    return None
PNG = 'data:image/png;base64,' + base64.b64encode(open(os.path.join(RAIZ, 'logos', 'arfa.png'), 'rb').read()).decode()
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        A = await br.new_context(viewport={'width': 1500, 'height': 1100}); await setup(A)
        B = await br.new_context(viewport={'width': 1920, 'height': 1080}); await setup(B)
        ov = await B.new_page(); ov.on('pageerror', lambda e: ERRS.append('OV ' + str(e)))
        await ov.goto(U + '/overlay.html?sala=lg01&preview'); await ov.wait_for_timeout(800)
        cp = await A.new_page(); cp.on('pageerror', lambda e: ERRS.append('CP ' + str(e)))
        await cp.goto(U + '/control.html?sala=lg01&nolock&debug'); await cp.wait_for_timeout(3000)
        W = cp.wait_for_timeout
        bug = lambda: ov.eval_on_selector_all('#bug img', 'es=>es.map(e=>e.getAttribute("src"))')
        grupos = lambda n: cp.eval_on_selector(f'[data-eqsel="{n}"]', 'e=>[...e.querySelectorAll("optgroup")].map(g=>[g.label,[...g.querySelectorAll("option")].map(o=>o.value)])')

        # ---- lista global ----
        ligas = await cp.eval_on_selector_all('[data-ptliga="0"] option', 'o=>o.map(x=>x.value)')
        ok('Asociación del partido: la lista global (Quillota, Los Placeres, ARFA y Forestal)', all(v in ligas for v in ('logos/quillota.png', 'logos/aflp.png', 'logos/arfa.png', 'aso/forestal')), ligas)
        await cp.select_option('[data-ptliga="0"]', 'aso/forestal'); await W(800)
        g = await grupos(1)
        ok('Menú del equipo: los 11 clubes de la Forestal, agrupados y primero', g and g[0][0] == 'Forestal' and len(g[0][1]) == 11 and 'eq/forestal/tranque-vergara' in g[0][1], g[:1])
        vals = [v for _, vs in g for v in vs]
        ok('En un partido de equipos no se ofrecen asociaciones como equipo (ni ARFA)', not any(v.startswith('logos/') for v in vals))
        ok('Torneo: la Forestal llega a OBS con su logo', (await ov.get_attribute('#bug .league img', 'src')) == 'logos/asociaciones/forestal.webp')
        await cp.select_option('[data-eqsel="1"]', 'eq/forestal/tranque-vergara'); await W(1200)
        ok('Elegir un club: nombre y abreviatura fijos (sin casillas para escribirlos)', await cp.evaluate("[__S().team1.name,__S().team1.abbr,__S().team1.logoId]") == ['Tranque Vergara', 'TVE', 'eq/forestal/tranque-vergara'] and await cp.locator('[data-f="team1.name"], [data-f="team1.abbr"]').count() == 0 and await cp.inner_text('[data-eqnom="1"]') == 'Tranque Vergara')
        ok('Su logo (en el repositorio) en el panel y en OBS', await cp.get_attribute('#eqL1', 'src') == 'logos/equipos/forestal/tranque-vergara.webp' and (await bug())[1] == 'logos/equipos/forestal/tranque-vergara.webp')
        ok('El logo del club existe y es una imagen WebP transparente', await cp.evaluate("fetch('logos/equipos/forestal/tranque-vergara.webp').then(r=>r.ok && r.headers.get('content-type').includes('webp'))"))
        await cp.evaluate("(()=>{const S=__S(); S.team1.name='OTRO NOMBRE'; S.team1.abbr='XX'; revisarLogos()})()"); await W(800)
        ok('Un club no puede quedar con otro nombre: vuelve al suyo', await cp.evaluate("[__S().team1.name,__S().team1.abbr]") == ['Tranque Vergara', 'TVE'])

        # ---- Recursos: solo Mis equipos ----
        secs = await cp.eval_on_selector_all('[data-panel="bib"] section[data-sec]', 'e=>e.map(x=>x.dataset.sec)')
        ok('Recursos: solo "Mis equipos" (sin la sección de asociaciones)', 'biblogos' in secs and 'biblogostor' not in secs and 'Mis equipos' in (await cp.text_content('[data-sec="biblogos"]') or ''), secs)
        ok('Recursos no muestra los clubes de las asociaciones', await cp.locator('#bibLogos .it').count() == 0 and await cp.locator('[data-bibvacio]').count() == 1)
        await cp.fill('[data-bibnuevo]', 'Olímpico'); await cp.press('[data-bibnuevo]', 'Enter'); await W(500)
        ok('No se puede crear un equipo con el nombre de un club de la lista global', await cp.evaluate('(__L().eq||[]).length') == 0)
        await cp.fill('[data-bibnuevo]', 'Los Galácticos'); await cp.press('[data-bibnuevo]', 'Enter'); await W(800)
        ok('Crear un equipo propio por su nombre', await cp.evaluate('__L().eq.map(x=>x.n)') == ['Los Galácticos'])
        await cp.set_input_files('#bibLogoUp', os.path.join(RAIZ, 'logos', 'aflp.png')); await W(1500)
        ok('Subir un logo crea un equipo con el nombre del archivo', await cp.evaluate("__L().eq.some(x=>x.n.toLowerCase()==='aflp' && x.src.startsWith('data:image/'))"))
        g = await grupos(2); mis = dict(g).get('Mis equipos', [])
        ok('Mis equipos aparecen en el menú del partido', len(mis) == 2, g)
        gal = await cp.evaluate("__L().eq.find(x=>x.n==='Los Galácticos').id")
        await cp.select_option('[data-eqsel="2"]', gal); await W(1200)
        ok('Elegir uno de Mis equipos: nombre fijo', await cp.evaluate('__S().team2.name') == 'Los Galácticos' and await cp.locator('[data-f="team2.name"]').count() == 0)
        i = await cp.evaluate("[...document.querySelectorAll('#bibLogos [data-bibname]')].findIndex(e=>e.value==='Los Galácticos')")
        await cp.fill(f'[data-bibname="{i}"]', 'Galácticos FC'); await cp.press(f'[data-bibname="{i}"]', 'Tab'); await W(1200)
        ok('Renombrar en Mis equipos cambia el nombre en el partido y en OBS', await cp.evaluate('__S().team2.name') == 'Galácticos FC' and ret('lg01', '/state')['state']['team2']['name'] == 'Galácticos FC')
        await cp.click('#swap'); await W(1500)
        ok('Intercambiar: cada equipo se lleva su nombre y su logo', await cp.evaluate('[__S().team1.name,__S().team2.name]') == ['Galácticos FC', 'Tranque Vergara'] and (await bug())[2] == 'logos/equipos/forestal/tranque-vergara.webp')
        await cp.click('#swap'); await W(1200)

        # ---- "Otro": escrito a mano y guardado en Mis equipos ----
        await cp.select_option('[data-eqsel="2"]', ''); await W(800)
        ok('"Otro": aparecen las casillas con el nombre que tenía', await cp.input_value('[data-f="team2.name"]') == 'Galácticos FC')
        await cp.fill('[data-f="team2.name"]', 'Deportivo Invitado'); await cp.fill('[data-f="team2.abbr"]', 'DIN'); await W(800)
        await cp.click('[data-eqguardar="2"]'); await W(1200)
        ok('"＋ Guardar en Mis equipos": queda guardado y fijo en el partido', await cp.evaluate("__L().eq.some(x=>x.n==='Deportivo Invitado' && x.ab==='DIN')") and (await cp.evaluate('__S().team2.logoId')).startswith('eq') and await cp.locator('[data-eqfijo="2"]').count() == 1)

        # ---- borrar uno en uso: queda como "Otro" con su nombre ----
        i = await cp.evaluate("[...document.querySelectorAll('#bibLogos [data-bibname]')].findIndex(e=>e.value==='Deportivo Invitado')")
        await cp.click(f'[data-biblogodel="{i}"]'); await W(300); await cp.click('#dlgSi'); await W(1200)
        ok('Borrar un equipo en uso: el partido lo conserva escrito a mano', await cp.evaluate("[__S().team2.name, __S().team2.logoId||'']") == ['Deportivo Invitado', ''] and await cp.locator('[data-f="team2.name"]').count() == 1)

        # ---- nombre escrito igual a un club: pasa a ser ese club ----
        await cp.fill('[data-f="team2.name"]', 'cd libertad'); await W(600); await cp.evaluate("revisarLogos()"); await W(800)
        ok('Un nombre escrito igual a un club de la lista (o su alias) pasa a ser ese club', await cp.evaluate("[__S().team2.name,__S().team2.logoId]") == ['Libertad', 'eq/forestal/libertad'])

        # ---- un servidor vacío no borra Mis equipos; borrarlos a propósito sí se envía ----
        n = await cp.evaluate('__L().eq.length')
        for u in await cp.evaluate('BROKERS'): retained.pop(u + '|' + await cp.evaluate('TOPIC_BASE') + 'lg01/logoseq', None)
        cp2 = await A.new_page(); cp2.on('pageerror', lambda e: ERRS.append('CP2 ' + str(e)))
        await cp2.add_init_script("try{for(const k of Object.keys(localStorage)) if(k.startsWith('pva2_')&&k!=='pva2_ui_v1') localStorage.removeItem(k)}catch(e){}")
        await cp2.goto(U + '/control.html?sala=lg01&nolock&debug'); await cp2.wait_for_timeout(3500)
        await cp.reload(); await cp.wait_for_timeout(3500)
        ok('Servidor sin Mis equipos + panel sin datos guardados: no se borran los del otro panel (y se vuelven a enviar)', await cp.evaluate('__L().eq.length') == n and ret('lg01', '/logoseq') and len(ret('lg01', '/logoseq')['items']) == n)
        await cp2.wait_for_timeout(1500)
        ok('…y el panel recién abierto los recibe', await cp2.evaluate('__L().eq.length') == n)
        while await cp.evaluate('__L().eq.length'):
            await cp.click('[data-biblogodel="0"]'); await W(300); await cp.click('#dlgSi'); await W(900)
        await cp2.wait_for_timeout(1500)
        ok('Borrar el último a propósito: se envía vacía y el otro panel también queda vacío', ret('lg01', '/logoseq')['items'] == [] and ret('lg01', '/logoseq').get('vacia') is True and await cp2.evaluate('__L().eq.length') == 0)
        await cp2.close()

        # ---- versión anterior: la biblioteca de equipos de la sala se vacía (queda copia en este navegador) ----
        brokers = await cp.evaluate('BROKERS'); base = await cp.evaluate('TOPIC_BASE') + 'lgv1'
        antiguo = json.dumps({'sentAt': 1000, 'from': 'viejo', 'mid': 'v:1', 'items': [{'id': 'eqold', 'n': 'Viejo', 'src': PNG}]})
        for u in brokers: retained[u + '|' + base + '/logoseq'] = antiguo
        ov2 = await B.new_page(); await ov2.goto(U + '/overlay.html?sala=lgv1&preview'); await ov2.wait_for_timeout(800)
        cv = await A.new_page(); cv.on('pageerror', lambda e: ERRS.append('CV ' + str(e)))
        await cv.goto(U + '/control.html?sala=lgv1&nolock&debug'); await cv.wait_for_timeout(3500)
        r = ret('lgv1', '/logoseq')
        ok('Biblioteca de equipos de una versión anterior: se vacía en la sala y se publica la nueva (v2)', await cv.evaluate('__L().eq.length') == 0 and r and r.get('v') == 2 and r['items'] == [])
        ok('Lo borrado queda guardado en este navegador por si hay que recuperarlo', await cv.evaluate("JSON.parse(localStorage.getItem('pva2_logos_equipos_borrados')).lgv1.items[0].id") == 'eqold')
        bo = await ov2.eval_on_selector_all('#bug img', 'es=>es.map(e=>(e.getAttribute("src")||"").slice(0,40))')
        ok('El overlay no usa la biblioteca anterior', not any(s.startswith('data:image/png') for s in bo), bo)   # (la visita AFLP toma por nombre la asociación propia 'aflp': correcto)
        await cv.evaluate("applyBackup({state: __S(), logos: {}, logosEquipos: [{id:'eqb', n:'Respaldo viejo', src:'logos/aflp.png'}], logosTorneos: []}, false)"); await W(500)
        ok('Un respaldo anterior a la separación no trae de vuelta los logos de equipos', await cv.evaluate('__L().eq.length') == 0)
        await cv.evaluate("applyBackup({state: __S(), logos: {}, logosEqV: 2, logosEquipos: [{id:'eqb', n:'Respaldo nuevo', src:'logos/aflp.png'}], logosTorneos: []}, false)"); await W(500)
        ok('Un respaldo nuevo sí trae su biblioteca de equipos', await cv.evaluate('__L().eq.length') == 1 and await cv.evaluate('makeBackup().logosEqV') == 2)
        await cv.close(); await ov2.close()

        # ---- migración del formato antiguo (copia local de una sala con logos subidos) ----
        viejo = {'app': 'overlay-futbol', 'version': '20261201-01', 'savedAt': 1, 'room': 'lgmig', 'rosters': {}, 'tanda': None,
                 'state': {'team1': {'name': 'SAN LUIS', 'logo': 'team1'}, 'team2': {'name': 'AFLP', 'logo': 'team2'}, 'introSub': 'COPA REGIONAL'},
                 'logos': {'team1': PNG, 'team2': 'logos/aflp.png', 'league': PNG + '#t', 'lib': [{'id': 'v1', 'n': 'Auspiciador', 'src': PNG + '#x'}]}}
        C = await br.new_context(viewport={'width': 1500, 'height': 1100}); await setup(C)
        await C.add_init_script(f"try{{localStorage.setItem('pva2_bk_lgmig', {json.dumps(json.dumps(viejo))})}}catch(e){{}}")
        cm = await C.new_page(); cm.on('pageerror', lambda e: ERRS.append('CM ' + str(e)))
        await cm.goto(U + '/control.html?sala=lgmig&nolock&debug'); await cm.wait_for_timeout(3500)
        m = await cm.evaluate("(()=>{const L=__L(),S=__S();return {eq:L.eq.map(x=>[x.n,x.src.length]),tor:L.tor.map(x=>x.n),t1:S.team1.logoId||'',t2:S.team2.logoId||'',lg:S.leagueLogoId||'',viejos:['team1','team2','league'].filter(k=>k in L),lib:(L.lib||[]).length}})()")
        ok('Migración: el logo subido del equipo pasa a Mis equipos con su nombre, y el equipo queda ligado a él', m['eq'] == [['SAN LUIS', len(PNG)]] and m['t1'].startswith('eq') and m['t2'] == '', m)
        ok('Migración: el logo del torneo pasa a la biblioteca de asociaciones', m['tor'] == ['COPA REGIONAL'] and m['lg'].startswith('tor') and not m['viejos'], m)
        await C.close()

        pe = [e for e in ERRS if not e.startswith('DELIVER')]
        ok('Sin errores en la página', not pe, pe[:3])
        await br.close()
    print(f'\nRESUMEN {sum(RES)}/{len(RES)}')
asyncio.run(main())
