"""Dos servidores a la vez: respaldo, sin duplicados, el más nuevo gana, ponerse al día, confirmaciones de OBS,
indicador en la cabecera, resincronización y Reenviar todo."""
import asyncio, json
src = open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src = src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])', '    except Exception as e: ERRS.append("DELIVER " + str(e)[:200])')
ERRS = []; exec(src)
from playwright.async_api import async_playwright
U = 'http://localhost:8766'; RES = []
S1 = 'wss://broker.emqx.io:8084/mqtt'; S2 = 'wss://broker.hivemq.com:8884/mqtt'; S3 = 'wss://test.mosquitto.org:8081/mqtt'
def ok(name, cond, extra=''):
    RES.append(bool(cond)); print(('OK   ' if cond else 'FALLA') + ' ' + name + (('  -> ' + str(extra)[:300]) if extra else ''), flush=True)

async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
        A = await br.new_context(viewport={'width': 1400, 'height': 1300}); await setup(A)
        B = await br.new_context(viewport={'width': 1920, 'height': 1080}); await setup(B)
        pages = []
        def watch(pg, tag):
            pg.on('pageerror', lambda e: ERRS.append(tag + ' ' + str(e))); pages.append(pg); return pg
        ov = watch(await B.new_page(), 'OV'); await ov.goto(U + '/overlay.html?sala=dos01')
        cp = watch(await A.new_page(), 'CP'); await cp.goto(U + '/control.html?nolock&sala=dos01&debug'); await cp.wait_for_timeout(3500)
        W = cp.wait_for_timeout
        hdr = lambda: cp.inner_text('#obsSt')
        async def down(url, v):
            (DOWN.add if v else DOWN.discard)(url)
            for pg in pages:
                try: await pg.evaluate('([u,v])=>window.__mq_down(u,v)', [url, v])
                except Exception: pass
        # --- conexión a los dos
        b = await cp.evaluate('(()=>{const s=document.querySelector("#cxBr").textContent;return s})()')
        ok('El panel se conecta a los tres servidores', b.count('🟢') == 3, b)
        ok('Estado de conexión normal en la cabecera', (await cp.inner_text('#status')) == 'Conectado', await cp.inner_text('#status'))
        # --- un gol llega una sola vez
        await cp.click('[data-goal="1"]'); await W(2500)
        ok('Gol enviado por dos servidores: el overlay lo cuenta una sola vez', await ov.inner_text('#s1') == '1', await ov.inner_text('#s1'))
        await cp.click('#startStop'); await W(3200)
        ck = await ov.inner_text('#clock')
        ok('Cronómetro iniciado por dos servidores: corre normal (no doble)', ck in ('00:02', '00:03', '00:04'), ck)
        await cp.click('#startStop'); await W(800)
        # --- confirmación e indicador
        await W(4000)
        h = await hdr(); ack = await cp.inner_text('#cxAck')
        ok('Cabecera: "OBS al día" con los tres servidores ●●●', 'OBS al día' in h and '●●●' in h, h)
        ok('OBS confirma cada cambio aplicado', 'OBS al día' in ack and 'confirmación' in ack, ack)
        # --- cae el servidor 1
        await down(S1, True); await W(1500)
        st = await cp.inner_text('#status'); b = await cp.inner_text('#cxBr'); h = await hdr()
        ok('Cae el servidor 1: el panel sigue conectado por los otros y lo indica', 'Conectado (2 de 3' in st and 'respaldo activo' in b and '○●●' in h, f'{st} | {b} | {h}')
        await cp.click('[data-goal="2"]'); await W(2500)
        ok('Con un servidor caído, los cambios llegan igual a OBS', await ov.inner_text('#s2') == '1', await ov.inner_text('#s2'))
        await W(1500); ack = await cp.inner_text('#cxAck')
        ok('Con un servidor caído, OBS sigue confirmando', 'OBS al día' in ack, ack)
        await down(S2, True); await W(1500)
        await cp.click('[data-goal="1"]'); await W(2500); s1x = await ov.inner_text('#s1')
        ok('Con dos de tres servidores caídos, los cambios siguen llegando por el tercero', s1x == '2' and '○○●' in await hdr(), f'{s1x} | {await hdr()}')
        await cp.evaluate("(()=>{const S=__S(); S.team1.score=1; S.team1.goals=(S.team1.goals||[]).slice(0,1); __commit();})()"); await W(1500)
        await down(S2, False); await W(1500)
        # --- vuelve el servidor 1: se pone al día
        old = json.loads(retained.get(S1 + '|overlayfutbol/v1/dos01/state', '{}')).get('state', {}).get('team2', {}).get('score')
        await down(S1, False); await W(4500)
        new = json.loads(retained.get(S1 + '|overlayfutbol/v1/dos01/state', '{}')).get('state', {}).get('team2', {}).get('score')
        ok('El servidor que vuelve recibe automáticamente la versión más nueva', old == 0 and new == 1, f'antes {old}, después {new}')
        b = await cp.inner_text('#cxBr')
        ok('Al volver, se ven los tres servidores en verde', b.count('🟢') == 3 and 'respaldo' not in b, b)
        # --- overlay nuevo con un servidor caído
        await down(S2, True); await down(S3, True)
        C = await br.new_context(viewport={'width': 1920, 'height': 1080}); await setup(C)
        ov2 = watch(await C.new_page(), 'OV2'); await ov2.goto(U + '/overlay.html?sala=dos01&preview'); await ov2.wait_for_timeout(2500)
        ok('Overlay abierto con solo un servidor funcionando: carga el marcador vigente', (await ov2.inner_text('#s1'), await ov2.inner_text('#s2')) == ('1', '1'))
        await down(S2, False); await down(S3, False); await W(4000)
        # --- servidor con datos viejos guardados: gana el más nuevo
        key = S2 + '|overlayfutbol/v1/dos01/state'
        st_now = json.loads(retained[key]); stale = json.loads(json.dumps(st_now))
        stale['state']['team1']['score'] = 7; stale['sentAt'] = st_now['sentAt'] - 600000; stale['mid'] = 'viejo:1'
        if 'm' in stale: stale['m'] = st_now.get('m', st_now['sentAt']) - 600000   # (la marca de orden también es vieja)
        if 'cambio' in stale: stale['cambio'] = stale['sentAt']   # un mensaje realmente viejo trae ambas horas antiguas
        retained[key] = json.dumps(stale)
        D = await br.new_context(viewport={'width': 1920, 'height': 1080}); await setup(D)
        ov3 = watch(await D.new_page(), 'OV3'); await ov3.goto(U + '/overlay.html?sala=dos01&preview'); await ov3.wait_for_timeout(5000)
        s3 = await ov3.inner_text('#s1')
        ok('Si un servidor tiene datos viejos guardados, el overlay usa los más nuevos', s3 == '1', f'marcador local {s3} (el viejo decía 7)')
        fixed = json.loads(retained[key])['state']['team1']['score']
        ok('…y ese servidor queda corregido automáticamente', fixed == 1, fixed)
        # --- panel recargado: no duplica ni pierde
        await cp.reload(); await cp.wait_for_timeout(3500)
        ok('Panel recargado con dos servidores: marcador intacto', (await cp.inner_text('#s1'), await cp.inner_text('#s2')) == ('1', '1'))
        await W(2500)
        ok('Overlay sigue con el marcador correcto tras recargar el panel', (await ov.inner_text('#s1'), await ov.inner_text('#s2')) == ('1', '1'))
        # --- OBS desconectado: el panel avisa que no confirma
        await ov.evaluate('window.__mq_setOff(true)')
        await cp.click('[data-goal="1"]'); await W(4200)
        h = await hdr()
        ok('Si OBS no confirma un cambio en 3 s, la cabecera avisa', 'no confirma' in h, h)
        await W(7000); h = await hdr()
        ok('Si OBS deja de dar señales, la cabecera dice "OBS desconectado"', 'desconectado' in h, h)
        await ov.evaluate('window.__mq_setOff(false)'); await W(5000)
        h = await hdr()
        ok('Al reconectar, OBS recibe lo que faltaba y vuelve "al día"', await ov.inner_text('#s1') == '2' and 'al día' in h, f'{await ov.inner_text("#s1")} | {h}')
        # --- resincronización de seguridad: un cambio que se perdió en silencio
        await ov.evaluate('window.__mq_off=true')   # conexión "colgada": no avisa, pero no recibe
        await cp.click('[data-goal="2"]'); await W(2000)
        before = await ov.inner_text('#s2')
        await ov.evaluate('window.__mq_off=false')
        await ov.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await W(2500)
        after = await ov.inner_text('#s2')
        ok('Resincronización: el overlay recupera un cambio que se había perdido', before == '1' and after == '2', f'{before} → {after}')
        # --- Reenviar todo a OBS
        a0 = await cp.evaluate('CXACK.at')
        await cp.click('.tabs [data-tab="sys"]'); await cp.click('#cxResend'); await W(2500)
        a1 = await cp.evaluate('CXACK.at'); body = await cp.inner_text('body')
        ok('"Reenviar todo a OBS" envía todo y OBS lo confirma', a1 > a0 and 'reenviado' in body.lower(), f'{a0} → {a1}')
        # --- clic en el indicador lleva a los detalles
        await cp.click('.tabs [data-tab="live"]'); await cp.click('#obsSt'); await W(500)
        ok('Clic en el indicador de la cabecera abre "Conexión con OBS"', await cp.is_visible('#cxk'))
        # --- un solo servidor con ?broker=
        E = await br.new_context(); await setup(E)
        cp2 = watch(await E.new_page(), 'CP2'); await cp2.goto(U + '/control.html?nolock&sala=dos02&broker=' + S1); await cp2.wait_for_timeout(3000)
        ok('Con ?broker= usa un solo servidor como antes', (await cp2.inner_text('#status')) == 'Conectado' and (await cp2.inner_text('#cxBr')).count('Servidor') == 1, await cp2.inner_text('#cxBr'))
        await cp.screenshot(path='/tmp/ov/dos_panel.png', clip={'x': 0, 'y': 0, 'width': 1400, 'height': 70})
        E2 = [e for e in ERRS if not e.startswith('DELIVER')]
        ok('Sin errores de JavaScript', not E2, E2[:3])
        await br.close()
    print('TOTAL', sum(RES), '/', len(RES))
asyncio.run(main())
