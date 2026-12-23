"""Plantillas de video propio en la tanda (ARFA SUB 17 y PVA SPORT): galería, versión, pantalla completa, duración."""
import asyncio, json
src = open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src = src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])', '    except Exception as e: ERRS.append("DELIVER " + str(e)[:200])')
ERRS = []; exec(src)
from playwright.async_api import async_playwright
U = 'http://localhost:8767'; RES = []
def ok(n, c, x=''):
    RES.append(bool(c)); print(('OK   ' if c else 'FALLA') + ' ' + n + (('  -> ' + str(x)[:300]) if x else ''), flush=True)

async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
        A = await br.new_context(viewport={'width': 1400, 'height': 1400}); await setup(A)
        await A.add_init_script("try{localStorage.setItem('pva2_ui_v1',JSON.stringify({tab:'tanda',secs:{}}))}catch(e){}")
        B = await br.new_context(viewport={'width': 1920, 'height': 1080}); await setup(B)
        ov = await B.new_page(); ov.on('pageerror', lambda e: ERRS.append('OV ' + str(e)))
        await ov.goto(U + '/overlay.html?sala=vid01')
        cp = await A.new_page(); cp.on('pageerror', lambda e: ERRS.append('CP ' + str(e)))
        await cp.goto(U + '/control.html?sala=vid01&tdlegacy&debug'); await cp.wait_for_timeout(3500)
        W = cp.wait_for_timeout
        await cp.click('#tdNew'); await W(300)
        g = await cp.inner_text('#tdTpl')
        gu = g.upper()
        ok('La galería tiene el grupo "Videos propios" con las dos plantillas', 'VIDEOS PROPIOS' in gu and 'VIDEO ARFA SUB 17' in gu and 'VIDEO PVA SPORT' in gu, g[:200])
        ok('Cada plantilla indica sus versiones y duración', '1 VERSIÓN' in gu and '12 VERSIONES' in gu and '5 S' in gu)
        n0 = await cp.evaluate('__TT().blocks.length')
        await cp.click('[data-t="ovPva"]'); await W(600)
        tb = await cp.evaluate('__TT().blocks'); nb = [b for b in tb if b['type'] == 'vPva']
        ok('Agregar "Video PVA SPORT" crea el bloque en el perfil', len(tb) == n0 + 1 and len(nb) == 1 and nb[0]['clip'] == 'pva-negro', nb)
        opts = await cp.eval_on_selector_all('#tdFields select[data-tdp="clip"] option', 'e=>e.map(o=>o.textContent)')
        ok('El editor permite escoger solo una versión (lista desplegable)', opts[:4] == ['⚫ Negro', '🔴 Rojo vino', '🔵 Azul', '⚫ Negro · versión 2'] and len(opts) == 12 and all('PVA 2027 · ' in o for o in opts[4:11]) and opts[11].startswith('🏟️ Túnel a la cancha'), opts)
        dis = await cp.evaluate('document.querySelector("#tdDur").disabled'); dv = await cp.input_value('#tdDur')
        ok('La duración es la del video (5 s) y no se puede cambiar', dis and dv == '5', dv)
        await cp.select_option('#tdFields select[data-tdp="clip"]', 'pva-rojo'); await W(800)
        ok('Elegir otra versión queda guardado', (await cp.evaluate("__TT().blocks.find(b=>b.type==='vPva').clip")) == 'pva-rojo')
        # al aire
        await cp.click('#tdView'); await ov.wait_for_timeout(2500)
        info = await ov.evaluate("""(()=>{const v=document.querySelector('#tblocks .blk.on video.clipv'); if(!v) return null; const r=v.getBoundingClientRect();
          return {src:v.dataset.src||v.getAttribute('src'), t:v.currentTime, paused:v.paused, w:r.width, h:r.height, x:r.left, y:r.top, ready:v.readyState,
                  tbg:document.querySelector('#tbg').classList.contains('show'), strip:document.querySelector('#strip').classList.contains('show')}})()""")
        ok('Al aire: OBS muestra el video elegido (Rojo vino)', info and info['src'].endswith('pva-rojo.mp4'), info)
        ok('El video se reproduce', info and not info['paused'] and info['t'] > 0.3, info)
        ok('Ocupa toda la pantalla 1920×1080', info and round(info['w']) == 1920 and round(info['h']) == 1080 and info['x'] == 0 and info['y'] == 0, info)
        ok('Sin fondo de la tanda ni franja inferior encima del video', info and not info['tbg'] and not info['strip'], info)
        await ov.screenshot(path='/tmp/ov/vid_pva.png')
        # las 7 versiones PVA 2027: cada una sale al aire, dura 6 s (como su archivo) y se ve completa
        for k in ['logo-blanco', 'logo-capas', 'placa-amarilla', 'barra-colores', 'contorno', 'circulo-turquesa', 'neon']:
            await cp.select_option('#tdFields select[data-tdp="clip"]', 'pva-2027-' + k); await W(500); d = await cp.input_value('#tdDur')
            await cp.click('#tdView'); await ov.wait_for_timeout(1800)
            i = await ov.evaluate("(()=>{const v=document.querySelector('#tblocks .blk.on video.clipv'); return v&&{src:v.dataset.src,t:v.currentTime,paused:v.paused,w:v.videoWidth,dur:v.duration}})()")
            ok('PVA 2027 al aire: ' + k, d == '6' and i and i['src'] == f'videos/clips/pva-2027-{k}.mp4' and not i['paused'] and i['t'] > 0.3 and i['w'] == 1920 and abs(i['dur'] - 6) < .1, (d, i))
        # Túnel a la cancha: dura 13 s y, al terminar, sale con el blanco que se desvanece (sin cortina); los demás videos siguen saliendo con cortina
        CUENTA = """(()=>{window.__wipes=0;window.__flashes=0;const w=document.getElementById('wipe'),f=document.getElementById('tflash');
          new MutationObserver(()=>{if(w.classList.contains('go'))window.__wipes++}).observe(w,{attributes:true,attributeFilter:['class']});
          new MutationObserver(()=>{if(f.classList.contains('go'))window.__flashes++}).observe(f,{attributes:true,attributeFilter:['class']});})()"""
        async def hasta_apagar(seg):
            for _ in range(int(seg * 10)):
                if await ov.evaluate("document.getElementById('tanda').classList.contains('off')"): return True
                await ov.wait_for_timeout(100)
            return False
        await cp.select_option('#tdFields select[data-tdp="clip"]', 'pva-tunel'); await W(500); d = await cp.input_value('#tdDur')
        await cp.click('#tdView'); await ov.wait_for_timeout(1200)
        i = await ov.evaluate("(()=>{const v=document.querySelector('#tblocks .blk.on video.clipv'); return v&&{src:v.dataset.src,t:v.currentTime,paused:v.paused,w:v.videoWidth,dur:v.duration}})()")
        ok('Túnel a la cancha al aire: 13 s, 1920×1080, se reproduce', d == '13' and i and i['src'] == 'videos/clips/pva-tunel.mp4' and not i['paused'] and i['w'] == 1920 and abs(i['dur'] - 13) < .1, (d, i))
        await ov.evaluate(CUENTA)
        await ov.wait_for_timeout(11000)   # el video llega al final y queda en blanco hasta que se apaga la tanda
        for _ in range(40):
            blanco = await ov.evaluate("(()=>{const v=document.querySelector('#tblocks .blk.on video.clipv'); return v&&{t:v.currentTime,ended:v.ended}})()")
            if blanco and (blanco['ended'] or blanco['t'] > 12.6): break
            await ov.wait_for_timeout(100)
        ok('El túnel termina y queda en blanco al aire', blanco and (blanco['ended'] or blanco['t'] > 12.5), blanco)
        await cp.click('#tdk [data-tds="ctl"]'); await cp.click('#tdPw'); fin = await hasta_apagar(3); await cp.click('#tdk [data-tds="ed"]'); await W(300)
        r = await ov.evaluate("({w:window.__wipes,f:window.__flashes,op:+getComputedStyle(document.getElementById('tflash')).opacity})")
        ok('Al apagar la tanda tras el túnel sale con el blanco (sin la cortina de colores)', fin and r['f'] == 1 and r['w'] == 0 and r['op'] > .1, r)
        await ov.wait_for_timeout(1400)
        op = await ov.evaluate("+getComputedStyle(document.getElementById('tflash')).opacity")
        ok('El blanco se desvanece y deja ver la transmisión', op < .02, op)
        await ov.screenshot(path='/tmp/ov/vid_tunel_salida.png')
        await cp.select_option('#tdFields select[data-tdp="clip"]', 'pva-negro'); await W(500)
        await cp.click('#tdView'); await ov.wait_for_timeout(1200); await ov.evaluate(CUENTA); await ov.wait_for_timeout(4500)
        await cp.click('#tdk [data-tds="ctl"]'); await cp.click('#tdPw'); fin = await hasta_apagar(3); await cp.click('#tdk [data-tds="ed"]'); await W(300)
        await ov.wait_for_timeout(2000)
        r = await ov.evaluate("({w:window.__wipes,f:window.__flashes,off:document.getElementById('tanda').classList.contains('off')})")
        ok('Otro video (Negro) sigue saliendo con la cortina de colores y sin blanco', fin and r['w'] >= 1 and r['f'] == 0 and r['off'], r)
        await cp.select_option('#tdFields select[data-tdp="clip"]', 'pva-rojo'); await W(500); await cp.click('#tdView'); await ov.wait_for_timeout(1500)   # la tanda vuelve al aire, como estaba antes de estas pruebas
        await cp.select_option('#tdFields select[data-tdp="clip"]', 'pva-rojo'); await W(500); await cp.click('#tdView'); await ov.wait_for_timeout(500)
        # volver a ponerlo al aire: parte desde el inicio
        await ov.wait_for_timeout(2000); t1 = await ov.evaluate("document.querySelector('#tblocks .blk.on video.clipv').currentTime")
        await cp.click('#tdView'); await ov.wait_for_timeout(500); t2 = await ov.evaluate("document.querySelector('#tblocks .blk.on video.clipv').currentTime")
        ok('Cada vez que sale al aire parte desde el comienzo', t1 > 2 and t2 < 1.5, f'{t1:.2f}s → {t2:.2f}s')
        # ARFA
        await cp.click('[data-tds="ctl"]'); await W(300); await cp.click('#tdNew'); await W(300); await cp.click('[data-t="ovArfa"]'); await W(600)
        opts = await cp.eval_on_selector_all('#tdFields select[data-tdp="clip"] option', 'e=>e.map(o=>o.textContent)')
        ok('"Video ARFA SUB 17": solo la versión Verde (la Azul se retiró)', opts == ['🟢 Verde'], opts)
        await cp.click('#tdView'); await ov.wait_for_timeout(2200)
        a = await ov.evaluate("(()=>{const v=document.querySelector('#tblocks .blk.on video.clipv');return v&&{src:v.dataset.src||v.getAttribute('src'),paused:v.paused}})()")
        ok('El video ARFA Verde sale al aire', a and a['src'].endswith('arfa-verde.mp4') and not a['paused'], a)
        pv = await ov.evaluate("[...document.querySelectorAll('#tblocks .blk:not(.on) video.clipv')].every(v=>v.paused)")
        ok('Los otros videos quedan en pausa', pv)
        await ov.screenshot(path='/tmp/ov/vid_arfa.png')
        # modo automático: duración 5 s y reparto
        tot = await cp.evaluate("TND_total(__TT())")
        r = await cp.evaluate("(()=>{const T=__TT(); const before=T.blocks.filter(b=>b.type==='vPva'||b.type==='vArfa').map(b=>TND_secs(b)); const d=TND_distribute(T, 240); const v=T.blocks.filter(b=>b.type==='vPva'||b.type==='vArfa').map(b=>d.durs?d.durs[b.id]:'x'); return {before, ok:d.ok, v}})()")
        ok('Repartir el tiempo total no cambia la duración de los videos', r['ok'] and all(x is None for x in r['v']) and r['before'] == [5, 5], r)
        await cp.click('[data-tds="ctl"]'); await W(300)
        lst = await cp.inner_text('#tdList')
        ok('La lista muestra los videos con 5 s', lst.count('· 5 s') >= 2, lst[:300])
        # guardado
        await cp.reload(); await cp.wait_for_timeout(3500)
        ok('Al recargar el panel los bloques de video siguen ahí con su versión', (await cp.evaluate("__TT().blocks.find(b=>b.type==='vPva').clip")) == 'pva-rojo')
        E = [e for e in ERRS if not e.startswith('DELIVER')]
        ok('Sin errores de JavaScript', not E, E[:3])
        await br.close()
    print('TOTAL', sum(RES), '/', len(RES))
asyncio.run(main())
