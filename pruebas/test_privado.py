"""Servidores públicos y/o privado (20261208-14), con servidores MQTT REALES locales (aedes):
uno "público" (sin claves) y uno "privado" que imita al EMQX Serverless (usuario y clave, máximo 1 MB por mensaje).
Prueba: interruptores y claves en el panel, link de OBS con red y usuario, conexión al privado, clave incorrecta,
mensajes grandes en partes (bajo 1 MB) y su limpieza, y ambos a la vez."""
import asyncio, os, subprocess, json, re, base64
from playwright.async_api import async_playwright
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
U = 'http://localhost:8766'; PUB = 8893; PRIV = 8894
LOC = f'&publicos=ws://localhost:{PUB}/mqtt&privado=ws://localhost:{PRIV}/mqtt'
RES = []; ERRS = []
def ok(n, c, x=''):
    RES.append(bool(c)); print(('OK   ' if c else 'FALLA') + ' ' + n + (('  -> ' + str(x)[:300]) if x else ''), flush=True)
ENV = dict(os.environ); ENV['NODE_PATH'] = os.pathsep.join(x for x in [ENV.get('NODE_PATH'), '/tmp/broker/node_modules'] if x)
def broker(puerto, **env):
    e = dict(ENV, **env)
    p = subprocess.Popen(['node', os.path.join(RAIZ, 'herramientas', 'broker-local.cjs'), str(puerto)], env=e, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    for _ in range(50):
        l = p.stdout.readline().decode()
        if 'broker ws' in l: return p
        if p.poll() is not None: return None
    return p

async def main():
    pub = broker(PUB); priv = broker(PRIV, USUARIOS='panel:clave-panel-1,obs-overlay:WXWpNPqt8cJbFxn5p9gh', MAX_MENSAJE='1048576')
    if not pub or not priv:
        print('AVISO prueba omitida: no se pudo iniciar el servidor MQTT local (falta aedes)'); print('\nRESUMEN 0/0'); return
    try:
        async with async_playwright() as p:
            br = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
            A = await br.new_context(viewport={'width': 1400, 'height': 1000}, bypass_csp=True)   # (la CSP real no permite ws://localhost)
            B = await br.new_context(viewport={'width': 1920, 'height': 1080}, bypass_csp=True)
            await A.add_init_script("try{if(!localStorage.getItem('pva2_ui_v1'))localStorage.setItem('pva2_ui_v1',JSON.stringify({tab:'all',secs:{}}))}catch(e){}")
            cp = await A.new_page(); cp.on('pageerror', lambda e: ERRS.append('CP ' + str(e)))
            await cp.goto(f'{U}/control.html?sala=privado1&nolock&debug{LOC}')
            await cp.wait_for_selector('#status.ok', timeout=15000)
            ok('Por omisión: solo servidores públicos', await cp.is_checked('#redPub') and not await cp.is_checked('#redPriv') and 'privado' not in await cp.inner_text('#cxBr'))
            ok('El link de OBS no lleva red ni claves con los públicos', '&red=' not in await cp.input_value('#lnkOverlay') and '#u=' not in await cp.input_value('#lnkOverlay'))

            # ---- cambiar a solo el privado ----
            await cp.check('#redPriv'); await cp.uncheck('#redPub')
            ok('Sin claves no se puede aplicar', await cp.is_disabled('#redAplicar') and 'Completa usuario y clave' in await cp.inner_text('#cxRed'))
            await cp.fill('#privClave', 'clave-panel-1')
            ok('Sin campos de usuario ni clave de OBS', not await cp.locator('#obsUsu').count())
            await cp.click('#redAplicar'); await cp.wait_for_timeout(300); await cp.click('#dlgSi')
            await cp.wait_for_selector('#status.ok', timeout=15000); await cp.wait_for_timeout(500)
            ok('Aplicar recarga el panel conectado SOLO al privado (con usuario y clave)', await cp.evaluate("localStorage.getItem('pva2_red')") == 'privado' and 'privado' in await cp.inner_text('#cxBr') and 'localhost' not in await cp.inner_text('#cxBr'), await cp.inner_text('#cxBr'))
            lnk = await cp.input_value('#lnkOverlay')
            ok('El link de OBS es corto: ?red=privado y sin usuario ni clave', '&red=privado' in lnk and '#' not in lnk and 'clave' not in lnk, lnk)
            ok('Aviso: OBS entra con su usuario de solo lectura', 'obs-overlay' in await cp.inner_text('#lnkPriv'))
            ok('El link del panel lleva la red pero ninguna clave', '&red=privado' in await cp.input_value('#lnkPanel') and '#' not in await cp.input_value('#lnkPanel'))

            # ---- OBS con el link ----
            await cp.fill('[data-f="team1.name"]', 'PRIVADO UNO'); await cp.wait_for_timeout(1200)
            ov = await B.new_page(); ov.on('pageerror', lambda e: ERRS.append('OV ' + str(e)))
            await ov.goto(lnk.replace('overlay.html?', 'overlay.html?preview&')); await ov.wait_for_timeout(2500)
            txt = lambda pg: pg.evaluate('document.body.textContent.toUpperCase()')
            ok('OBS se conecta al privado con el usuario de lectura incluido y recibe lo guardado', 'PRIVADO UNO' in await txt(ov))
            await cp.fill('[data-f="team2.name"]', 'EN VIVO PRIVADO'); await cp.wait_for_timeout(1500)
            ok('Cambios en vivo por el privado', 'EN VIVO PRIVADO' in await txt(ov))
            ok('Las vistas previas del panel usan el mismo servidor y usuario', await cp.evaluate("[...document.querySelectorAll('iframe')].every(f => !f.src || (f.src.includes('red=privado') && f.src.includes('#u=panel')))"))

            # ---- clave incorrecta: avisa y no insiste ----
            C = await br.new_context(bypass_csp=True)
            await C.add_init_script("localStorage.setItem('pva2_ui_v1',JSON.stringify({tab:'all',secs:{}}));localStorage.setItem('pva2_red','privado');localStorage.setItem('pva2_priv_panel',JSON.stringify({u:'panel',p:'mala'}))")
            cm = await C.new_page(); await cm.goto(f'{U}/control.html?sala=privado1&nolock{LOC}'); await cm.wait_for_timeout(3000)
            ok('Clave incorrecta: el panel lo dice y no queda conectado', 'Usuario o clave incorrectos' in await cm.inner_text('#cxBr') and not await cm.locator('#status.ok').count(), await cm.inner_text('#cxBr'))
            await C.close()
            ob = await B.new_page(); await ob.goto(lnk.replace('overlay.html?', 'overlay.html?preview&') + '#u=obs-overlay&p=mala'); await ob.wait_for_timeout(2500)
            ok('Un link antiguo con clave sigue mandando (clave mala: no se conecta)', 'PRIVADO UNO' not in await txt(ob)); await ob.close()

            # ---- mensajes grandes: en partes de menos de 1 MB ----
            img = 'data:image/png;base64,' + base64.b64encode(os.urandom(330000)).decode()   # ~440 000 caracteres cada uno
            r = await cp.evaluate("""(img) => { const L = __L(); L.eq = [0, 1, 2].map(i => ({ id: 'eqg' + i, n: 'Grande ' + i, src: img })); commitLogosEq(); return JSON.stringify(L.eq).length; }""", img)
            await cp.wait_for_timeout(3000)
            ov2 = await B.new_page(); await ov2.goto(lnk.replace('overlay.html?', 'overlay.html?preview&')); await ov2.wait_for_timeout(4000)
            await cp.fill('[data-f="team1.name"]', 'Grande 1'); await cp.wait_for_timeout(2000)
            usa = await ov2.evaluate("[...document.querySelectorAll('#bug img')].some(i => (i.getAttribute('src') || '').length > 400000)")
            ok(f'Biblioteca de {r // 1000} 000 caracteres (más de 1 MB): llega en partes por el privado y OBS la usa', usa and await cp.locator('#status.ok').count() == 1, r)
            ok('El panel sigue conectado (ninguna parte superó 1 MB)', 'privado' in await cp.inner_text('#cxBr') and '🟢' in await cp.inner_text('#cxBr'))
            # sin partes, el privado lo habría rechazado (corta la conexión): así se comprueba que imita al EMQX
            rech = await cp.evaluate("""(url) => new Promise(res => {
              const c = mqtt.connect(url, { clientId: 'x' + Math.random(), keepalive: 10, reconnectPeriod: 60000, connectTimeout: 6000, clean: true, username: 'panel', password: 'clave-panel-1' });
              c.on('connect', () => { c.publish('prueba/grande', 'x'.repeat(1100000), { qos: 1 }); });
              c.on('close', () => res('cortado')); setTimeout(() => res('sigue'), 5000);
            })""", f'ws://localhost:{PRIV}/mqtt')
            ok('El servidor de prueba corta un mensaje de más de 1 MB sin partes (como EMQX)', rech == 'cortado', rech)
            await cp.evaluate("__L().eq = [__L().eq[1]]; commitLogosEq();"); await cp.wait_for_timeout(2500)
            ov3 = await B.new_page(); await ov3.goto(lnk.replace('overlay.html?', 'overlay.html?preview&')); await ov3.wait_for_timeout(4000)
            ok('Al achicarse, sobra una parte menos: lo guardado vuelve a armarse bien', 'EN VIVO PRIVADO' in await txt(ov3) and await ov3.evaluate("[...document.querySelectorAll('#bug img')].some(i => (i.getAttribute('src') || '').length > 400000)"))
            for x in (ov2, ov3): await x.close()

            # ---- ambos a la vez ----
            await cp.check('#redPub'); await cp.click('#redAplicar'); await cp.wait_for_timeout(300); await cp.click('#dlgSi')
            await cp.wait_for_selector('#status.ok', timeout=15000); await cp.wait_for_timeout(1500)
            br_txt = await cp.inner_text('#cxBr')
            ok('Ambos: conectado al privado y al público', br_txt.count('🟢') == 2 and 'privado' in br_txt, br_txt)
            ok('El link de OBS lleva ?red=ambos y ninguna clave', '&red=ambos' in (v := await cp.input_value('#lnkOverlay')) and '#' not in v)
            # volver a públicos: el link ya no lleva claves
            await cp.uncheck('#redPriv'); await cp.click('#redAplicar'); await cp.wait_for_timeout(300); await cp.click('#dlgSi')
            await cp.wait_for_selector('#status.ok', timeout=15000)
            ok('Volver a solo públicos: el link de OBS ya no lleva claves', '#u=' not in await cp.input_value('#lnkOverlay') and await cp.evaluate("localStorage.getItem('pva2_red')") == 'publico')
            ok('Sin errores en las páginas', not ERRS, ERRS[:3])
            await br.close()
    finally:
        for x in (pub, priv):
            if x: x.kill()
    print(f'\nRESUMEN {sum(RES)}/{len(RES)}')
asyncio.run(main())
