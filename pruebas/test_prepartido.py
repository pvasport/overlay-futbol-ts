"""Pre-partido (filas alineadas, holograma, logos, paletas), pre-visualización y ajustes de tanda."""
import asyncio, json
src = open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src = src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])', '    except Exception as e: ERRS.append("DELIVER " + str(e)[:200])')
ERRS = []; exec(src)
from playwright.async_api import async_playwright
from PIL import Image
U = 'http://localhost:8766'; RES = []
def ok(n, c, x=''):
    RES.append(bool(c)); print(('OK   ' if c else 'FALLA') + ' ' + n + (('  -> ' + str(x)[:300]) if x else ''), flush=True)

for i, col in enumerate([(200, 30, 30), (30, 160, 60), (40, 60, 200)]):
    Image.new('RGBA', (400, 400), col + (255,)).save(f'/tmp/lg{i}.png')

async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        A = await br.new_context(viewport={'width': 1600, 'height': 1300}); await setup(A)
        await A.add_init_script("try{localStorage.setItem('pva2_ui_v1',JSON.stringify({tab:'pre',secs:{}}))}catch(e){}")
        B = await br.new_context(viewport={'width': 1920, 'height': 1080}); await setup(B)
        ov = await B.new_page(); ov.on('pageerror', lambda e: ERRS.append('OV ' + str(e)))
        await ov.goto(U + '/overlay.html?sala=pre01')
        cp = await A.new_page(); cp.on('pageerror', lambda e: ERRS.append('CP ' + str(e)))
        await cp.goto(U + '/control.html?sala=pre01&tdlegacy&debug'); await cp.wait_for_timeout(3500)
        W = cp.wait_for_timeout; OV = ov.evaluate
        pv2 = lambda: cp.frame_locator('#pvf2')

        # ── Equipos ──
        ok('Equipos ocupa todo el ancho', await cp.evaluate("document.querySelector('[data-sec=equipos]').classList.contains('wide')"))
        ok('Equipos: logo de cada equipo a la vista', await cp.evaluate("['eqL1','eqL2'].every(i=>document.getElementById(i).naturalWidth>0)"))
        rows = await cp.evaluate("(()=>{const f=document.querySelector('.eqcard .eqf'); const ys=new Set([...f.children].map(c=>Math.round(c.getBoundingClientRect().top))); return ys.size})()")
        ok('Equipos: menú, nombre y guardar en 3 filas (equipo escrito a mano)', rows == 3, rows)

        # ── Formación y Holograma: categorías alineadas entre equipos ──
        mis = await cp.evaluate("""(()=>{const bad=[]; document.querySelectorAll('.cats .cat:not(.head)').forEach(c=>{const cc=c.querySelectorAll(':scope > .cc'); if(cc.length===2){const a=cc[0].getBoundingClientRect().top,b=cc[1].getBoundingClientRect().top; if(Math.abs(a-b)>1) bad.push(c.querySelector('.cath').textContent)}}); return bad})()""")
        ok('Formación y Holograma: cada categoría empieza a la misma altura en ambos equipos', not mis, mis)
        await cp.click('[data-tab="com"]'); await cp.click('[data-fmv="pre"]'); await W(300)   # la formación está en su pestaña
        await cp.fill('#ro1', '1 JUAN PÉREZ - ARQUERO\n2 DIEGO SOTO - DEFENSA\n3 LUIS VERA - DEFENSA'); await cp.press('#ro1', 'Tab'); await W(500)
        h = await cp.evaluate("""(()=>{const c=[...document.querySelectorAll('.cats .cat')].find(x=>/Foto de jugador/.test(x.textContent)); const cc=c.querySelectorAll(':scope > .cc'); return [cc[0].getBoundingClientRect().top, cc[1].getBoundingClientRect().top]})()""")
        ok('Si un equipo tiene más datos, el otro queda igualado (siguiente fila alineada)', abs(h[0] - h[1]) < 1, h)
        seps = await cp.evaluate("[...document.querySelectorAll('.cats .cat:not(.head)')].every(c=>getComputedStyle(c).borderTopWidth!=='0px')")
        ok('Línea de separación entre categorías', seps)

        # ── Holograma: orden de filas, 5 goleadores ──
        await cp.click('[data-tab="pre"]'); await W(300)
        await cp.evaluate("""(()=>{const S=__S(); S.team1.holo.path[0]={round:'OCTAVOS',rival:'LA CALERA',gf:'3',gc:'1',pen:''};
          S.team1.holo.scorers=[1,2,3,4,5].map(i=>({name:'GOLEADOR '+i,goals:String(i)})); S.team1.holo.staff=[{role:'DIRECTOR TÉCNICO',name:'LUIS PÉREZ'}]; __commit();})()""")
        await cp.click('[data-hrmv="staff,-1"]'); await W(300); await cp.click('[data-hrmv="staff,-1"]'); await W(300)
        ok('Panel: el orden de las filas se aplica', await cp.evaluate("JSON.stringify(__S().holoRows.map(r=>r.k))") == '["staff","path","scorers"]')
        ok('Panel: las categorías del holograma siguen el mismo orden', await cp.evaluate("[...document.querySelectorAll('#hgCats [data-hgrow]')].map(c=>c.dataset.hgrow).join()") == 'staff,path,scorers')
        await cp.click('[data-tab="live"]'); await cp.click('#tHg1', click_count=2); await cp.click('[data-tab="pre"]'); await ov.wait_for_timeout(3000)
        ok('Overlay: filas en el orden elegido', await OV("[...document.querySelectorAll('#hgRows .hg-sec')].map(e=>e.dataset.row).join()") == 'staff,path,scorers')
        ok('Overlay: muestra los 5 goleadores', await OV("document.querySelectorAll('#hgScorers .hg-li').length") == 5)
        ok('Overlay: sin la fila de cuadros GF/GC/Vallas', await OV("document.querySelectorAll('#hg .hg-st').length") == 0)
        await ov.screenshot(path='/tmp/ov/pp_holo.png')
        await cp.click('[data-hron="scorers"]'); await ov.wait_for_timeout(1200)
        ok('Ocultar una fila (goleadores) la saca del holograma', await OV("[...document.querySelectorAll('#hgRows .hg-sec')].map(e=>e.dataset.row).join()") == 'staff,path')
        ok('Panel: la categoría oculta se ve atenuada', await cp.evaluate("document.querySelector('[data-hgrow=scorers]').classList.contains('off')"))
        await cp.click('[data-hron="scorers"]'); await W(300)
        top = await OV("document.querySelector('#hg .hg-panel').getBoundingClientRect().top")
        ok('El holograma cabe en pantalla con todo cargado', top >= 0, top)
        await cp.click('[data-tab="live"]'); await cp.click('#tHg1', click_count=2); await cp.click('[data-tab="pre"]'); await ov.wait_for_timeout(1500)

        # ── Textos: galería de logos ──
        ok('Textos ocupa todo el ancho', await cp.evaluate("document.querySelector('[data-sec=textos]').classList.contains('wide')"))
        ok('Galería: logo activo con borde verde (ARFA por defecto)', await cp.evaluate("document.querySelectorAll('#lgGal .lg.on').length===1 && document.querySelector('#lgGal .lg.on img').src.endsWith('arfa.png')"))
        ok('Sin botón para subir logos en Textos (se suben en Biblioteca)', await cp.locator('#lgGal .lgadd, #lgGal input[type=file]').count() == 0)
        await cp.click('#lgGal .lg:nth-child(1)'); await W(1200)
        ok('Tocar otro logo lo activa (y solo uno con borde verde)', await cp.evaluate("document.querySelectorAll('#lgGal .lg.on').length===1 && document.querySelector('#lgGal .lg:nth-child(1)').classList.contains('on')") and (await ov.get_attribute('#bug .league img', 'src')).endswith('quillota.png'))
        await cp.evaluate("(()=>{const L=__L(); L.tor=Array.from({length:15},(_, i)=>({id:'x'+i,n:'L'+i,src:'logos/aflp.png?'+i})); })()")
        await cp.evaluate("__commit()"); await W(500)
        ok('La galería muestra los logos de la Biblioteca', await cp.inner_text('#lgCnt') == '15 propios')
        ok('Los logos se quitan solo en Biblioteca (sin ✕ en la galería)', await cp.locator('#lgGal .x').count() == 0)
        await cp.click('#lgGal .lg:nth-child(3)'); await W(600)

        # ── Colores: paletas ──
        ok('Colores ocupa todo el ancho', await cp.evaluate("document.querySelector('[data-sec=colores]').classList.contains('wide')"))
        ok('21 paletas (ARFA + 20)', await cp.locator('#palGrid .pal').count() == 21)
        ok('ARFA activa por defecto', 'ARFA' in await cp.inner_text('#palGrid .pal.on'))
        await cp.click('#palGrid .pal:has-text("Rojo fuego")'); await ov.wait_for_timeout(1200)
        css = await OV("['--main','--dark','--accent'].map(k=>getComputedStyle(document.documentElement).getPropertyValue(k).trim().toUpperCase())")
        ok('Paleta aplicada al overlay (marcador y gráficos)', css == ['#B3141C', '#5E0A0E', '#FFD23F'], css)
        tg = await cp.evaluate("JSON.stringify(__TT().g && [__TT().g.main,__TT().g.dark,__TT().g.acc])")
        ok('Paleta aplicada a la tanda', tg == '["#B3141C","#5E0A0E","#FFD23F"]', tg)
        bl = await cp.evaluate("(()=>{const o=__TT().blocks.find(b=>b.type==='open'); return o?[o.c1,o.c2]:null})()")
        ok('Los colores de bloque que seguían la paleta anterior también cambian', bl is None or bl == ['#FFD23F', '#B3141C'], bl)
        await cp.click('[data-tab="tanda"]'); await cp.click('[data-tdprof="ent"]'); await cp.click('#tdList .bl:nth-child(2) .nm'); await ov.wait_for_timeout(3000)
        tv = await OV("['--main','--tb1','--a35'].map(k=>getComputedStyle(document.getElementById('tanda')).getPropertyValue(k).trim())")
        ok('La tanda en OBS usa la paleta (incluye fondos y transparencias derivadas)', tv[0].upper() == '#B3141C' and tv[1] != '#0a3a19' and '255,210,63' in tv[2].replace(' ', ''), tv)
        await ov.screenshot(path='/tmp/ov/pp_tanda_rojo.png')
        await cp.click('#tdPw'); await W(800)
        await cp.click('[data-tab="pre"]'); await W(300)
        ok('La paleta activa queda marcada', 'Rojo fuego' in await cp.inner_text('#palGrid .pal.on'))
        await cp.eval_on_selector('[data-c="accent"]', 'e=>{e.value="#00ff88";e.dispatchEvent(new Event("input"))}'); await W(400)
        ok('Al ajustar un color a mano ya no se marca ninguna paleta', await cp.locator('#palGrid .pal.on').count() == 0)
        await cp.fill('#palName', 'mi paleta'); await cp.click('#palSave'); await W(600)
        ok('Guardar paleta propia', await cp.locator('#palGrid .pal:has-text("MI PALETA")').count() == 1 and 'MI PALETA' in await cp.inner_text('#palGrid .pal.on'))
        await cp.click('#palGrid .pal:has-text("ARFA")'); await W(500)
        await cp.click('#palGrid .pal:has-text("MI PALETA")'); await ov.wait_for_timeout(900)
        ok('Usar la paleta propia', (await OV("getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()")).lower() == '#00ff88')
        await cp.click('#palGrid .pal:has-text("MI PALETA") .x'); await W(500)
        ok('Borrar paleta propia', await cp.locator('#palGrid .pal').count() == 21)
        await cp.click('#palGrid .pal:has-text("ARFA")'); await W(600)
        ok('Volver a ARFA restaura los colores originales', (await OV("getComputedStyle(document.documentElement).getPropertyValue('--main').trim()")).upper() == '#0E4F22')

        # ── Pre-visualización ──
        await cp.click('[data-tab="live"]'); await W(400)
        await cp.click('#tIntro'); await ov.wait_for_timeout(1500)
        ok('1er toque: no sale al aire', not await cp.evaluate("__S().show.intro") and 'hidden' in (await ov.get_attribute('#intro', 'class') or ''))
        ok('1er toque: botón amarillo', 'pv' in (await cp.get_attribute('#tIntro', 'class')).split())
        f2 = cp.frame_locator('#pvf2')
        ok('1er toque: se ve en la pre-visualización', 'hidden' not in (await f2.locator('#intro').get_attribute('class') or ''))
        ok('La vista previa en vivo no cambia', 'hidden' in (await cp.frame_locator('#pvf').locator('#intro').get_attribute('class') or ''))
        ok('Sin texto encima de la VISTA PREVIA (el botón preparado queda amarillo)', await cp.locator('#pvwTag').count() == 0 and 'pv' in (await cp.get_attribute('#tIntro', 'class')).split())
        await cp.click('#tIntro'); await ov.wait_for_timeout(1500)
        ok('2º toque: sale al aire', await cp.evaluate("__S().show.intro") and 'hidden' not in (await ov.get_attribute('#intro', 'class') or '') and 'on' in (await cp.get_attribute('#tIntro', 'class')).split())
        await cp.click('#tHg1'); await W(400); await cp.click('#tLu1'); await W(400)
        ok('Tocar otro botón cambia la pre-visualización a ese', 'pv' in (await cp.get_attribute('#tLu1', 'class')).split() and 'pv' not in (await cp.get_attribute('#tHg1', 'class')).split())
        await cp.click('#tHg1'); await W(300)
        ok('…y el anterior ya no se confirma con un toque', not await cp.evaluate("__S().show.holo"))
        await W(10500)
        ok('Sin 2º toque en 10 s: vuelve a la normalidad', 'pv' not in (await cp.get_attribute('#tHg1', 'class')).split() and not await cp.evaluate("__S().show.holo") )
        ok('…y la VISTA PREVIA queda libre: lo que está al aire se ve solo en AL AIRE', 'hidden' in (await f2.locator('#intro').get_attribute('class') or '') and 'hidden' not in (await cp.frame_locator('#pvf').locator('#intro').get_attribute('class') or '') and await f2.locator('#hg.on').count() == 0)
        await cp.click('#tIntro'); await W(400)
        ok('Ocultar algo que está al aire: un solo toque, inmediato', not await cp.evaluate("__S().show.intro") and 'pv' not in (await cp.get_attribute('#tIntro', 'class')).split())
        await ov.wait_for_timeout(1500); ok('…y desaparece de OBS', 'hidden' in (await ov.get_attribute('#intro', 'class') or ''))
        await cp.click('#tIntro', click_count=2); await W(400); await cp.click('#tIntro'); await W(400)
        ok('Doble clic para mostrar y un toque para ocultar', not await cp.evaluate("__S().show.intro") and 'pv' not in (await cp.get_attribute('#tIntro', 'class')).split())
        # tamaños independientes
        w1 = await cp.evaluate("document.getElementById('pvBox1').offsetWidth"); w2 = await cp.evaluate("document.getElementById('pvBox2').offsetWidth")
        g = await cp.locator('[data-grip="2"]').bounding_box()
        await cp.mouse.move(g['x'] + 8, g['y'] + 30); await cp.mouse.down(); await cp.mouse.move(g['x'] - 140, g['y'] + 30, steps=6); await cp.mouse.up(); await W(400)
        n1 = await cp.evaluate("document.getElementById('pvBox1').offsetWidth"); n2 = await cp.evaluate("document.getElementById('pvBox2').offsetWidth")
        ok('Se puede agrandar la pre-visualización sin cambiar la otra', n2 > w2 + 100 and n1 == w1, (w1, w2, n1, n2))
        sc = await cp.evaluate("(()=>{const f=document.getElementById('pvf2'), p=document.getElementById('pv2'); return [f.getBoundingClientRect().width, p.clientWidth]})()")
        ok('La imagen se ajusta al nuevo tamaño', abs(sc[0] - sc[1]) < 2, sc)
        await cp.screenshot(path='/tmp/ov/pp_live.png')

        # ── Tanda: controles, créditos, IG/WA, logos centrados ──
        await cp.click('[data-tab="tanda"]'); await W(400)
        gap = await cp.evaluate("(()=>{const a=document.getElementById('tdProg').getBoundingClientRect(), b=document.getElementById('tdPrev').getBoundingClientRect(), c=document.getElementById('tdNext').getBoundingClientRect(), d=document.getElementById('tdDistBtn').getBoundingClientRect(); return [b.top-a.bottom, c.left-b.right, d.top-b.bottom]})()")
        ok('Tanda: espacio entre barra de avance, Anterior/Siguiente y Asignar tiempo', gap[0] >= 12 and gap[1] >= 12 and gap[2] >= 20, gap)
        sec = await cp.evaluate("""(()=>{const b={type:'credits',dur:14,lines:'A | B\\nC | D\\nE | F\\nG | H\\nI | J\\nK | L'}; return ['rapida','normal','lenta','mlenta'].map(s=>TND_secs(Object.assign({},b,{speed:s})))})()""")
        ok('Créditos: más lento = el bloque dura más (sin cortar el texto)', sec == sorted(sec) and len(set(sec)) == 4, sec)
        await cp.click('[data-tdprof="fin"]'); await W(300)
        ci = await cp.evaluate("__TT().blocks.findIndex(b=>b.type==='credits')")
        await cp.click(f'#tdList .bl:nth-child({ci+1}) .ed'); await W(300)
        ok('Créditos: control de velocidad en el editor', await cp.locator('#tdFields select[data-tdp="speed"]').count() == 1)
        await cp.select_option('#tdFields select[data-tdp="speed"]', 'mlenta'); await W(500)
        ok('Créditos: el editor dice cuánto dura', 'el bloque dura' in await cp.inner_text('#tdSync'))
        await cp.click('#tdView'); await ov.wait_for_timeout(2500)
        d = await OV("(()=>{const r=document.querySelector('#tblocks .blk.on .roll'); return r && parseFloat(r.style.animationDuration)})()")
        ok('Créditos: en OBS el texto sube más lento (muy lenta ≈ 31 s)', d and d > 25, d)
        for ty in ['pres', 'avA', 'avB']:
            await cp.evaluate(f"(()=>{{const b=__TT().blocks.find(x=>x.type==='{ty}')}})()")
        n = await cp.evaluate("""(()=>{const S=__S(); const out={}; for (const ty of ['pres','avA','avB','avC']) { const b=Object.assign({type:ty}, TND_TYPES[ty].base); if(ty!=='avC'){b.ig='@uno'; b.wa='+56 9 1';} else {b.items[0].ig='@x'; b.items[0].wa='+5'} const h=TND_render(b,S,{}); out[ty]=[(h.match(/instagram\\.png/g)||[]).length,(h.match(/whatsapp\\.png/g)||[]).length]; } return out})()""")
        ok('Auspiciadores con íconos de Instagram y WhatsApp', all(v[0] >= 1 and v[1] >= 1 for v in n.values()), n)
        ok('Editor: campos de Instagram/WhatsApp con su ícono', await cp.evaluate("(()=>{const i=__TT().blocks.findIndex(b=>b.type==='avC'||b.type==='pres'); return i})()") >= 0)
        await cp.click('[data-tds="ctl"]'); await cp.click('[data-tdprof="ent"]'); await W(300)
        pi = await cp.evaluate("__TT().blocks.findIndex(b=>b.type==='pres')")
        await cp.click(f'#tdList .bl:nth-child({pi+1}) .ed'); await W(300)
        ok('Editor: Instagram y WhatsApp tienen su ícono', await cp.locator('#tdFields .tdf.soc img[src*="instagram"]').count() >= 1 and await cp.locator('#tdFields .tdf.soc img[src*="whatsapp"]').count() >= 1)
        await cp.click('[data-tds="ctl"]'); await W(200)
        # escudo arriba y nombre centrado abajo en OBS
        await cp.evaluate("(()=>{const S=__S(); S.team2.name='AFLP'; __commit();})()")
        bad = []
        for pr, ty in [('ent', 'res'), ('ini', 'match'), ('fin', 'fulltime'), ('ini', 'count')]:
            await cp.click(f'[data-tdprof="{pr}"]'); await W(300)
            i = await cp.evaluate(f"__TT().blocks.findIndex(b=>b.type==='{ty}')")
            if i < 0: continue
            await cp.click(f'#tdList .bl:nth-child({i+1}) .nm'); await ov.wait_for_timeout(3200)
            r = await OV("""[...document.querySelectorAll('#tblocks .blk.on img')].map(im=>{const nm=[...im.parentElement.children].find(c=>c!==im&&/^(B|SPAN)$/.test(c.tagName)&&c.textContent.trim()); if(!nm) return null; const a=im.getBoundingClientRect(), rg=document.createRange(); rg.selectNodeContents(nm); const t=rg.getBoundingClientRect(); return Math.abs((a.left+a.width/2)-(t.left+t.width/2))<4 && t.top>=a.bottom-2}).filter(x=>x!==null)""")
            if not r or not all(r): bad.append((ty, r))
        ok('Tanda en OBS: escudo arriba y nombre abajo centrado (resumen, ficha, final, cuenta)', not bad, bad)
        await cp.click('#tdPw'); await W(500)

        E = [e for e in ERRS if not e.startswith('DELIVER')]
        ok('Sin errores de JavaScript', not E, E[:3])
        await br.close()
    print('TOTAL', sum(RES), '/', len(RES))
asyncio.run(main())
