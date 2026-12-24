"""Una tanda por partido: filas en la pestaña Tanda (contenido en Biblioteca), la tanda nace, se copia y se borra con su
partido, solo la del partido activo sale al aire (y OBS usa esa), cambiar de partido con la tanda al aire pide
confirmación y la apaga; imágenes nombradas (lib:id) en vez de copiadas, y las antiguas pasan a la Biblioteca."""
import asyncio, os, base64
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src=src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])','    except Exception as e: ERRS.append("DELIVER "+str(e)[:200])')
ERRS=[]; exec(src)
from playwright.async_api import async_playwright
U='http://localhost:8766'; RES=[]
PNG='data:image/png;base64,' + base64.b64encode(bytes.fromhex('89504e470d0a1a0a0000000d4948445200000001000000010806000000'
    '1f15c4890000000d49444154789c6360f80f000001010000182dd7560000000049454e44ae426082')).decode()
def ok(n,c,x=''):
    RES.append(c); print(('OK   ' if c else 'FALLA')+' '+n+(('  -> '+str(x)) if x else ''))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        A=await b.new_context(viewport={'width':1300,'height':2800}); await setup(A)
        B=await b.new_context(viewport={'width':1920,'height':1080}); await setup(B)
        ov=await B.new_page(); ov.on('pageerror',lambda e:ERRS.append('OV '+str(e))); await ov.goto(U+'/overlay.html?sala=tn01&preview&debug')
        cp=await A.new_page(); cp.on('pageerror',lambda e:ERRS.append('CP '+str(e))); await cp.goto(U+'/control.html?sala=tn01&nolock&debug'); await cp.wait_for_timeout(3000)
        W=cp.wait_for_timeout; E=cp.evaluate; tab=lambda t: cp.click(f'.tabs [data-tab="{t}"]')
        ids = lambda: E("__S().partidos.map(p=>p.id)")

        # ---- la tanda DEFAULT ----
        r = await E("(()=>{const T=__TS(), d=__S().partidos[0].id; return [Object.keys(T.tandas).length, !!T.tandas[d], Array.isArray(T.tpl)]})()")
        ok('Sala existente: una tanda, la del partido DEFAULT', r == [1, True, True], r)
        await tab('tanda'); await W(400)
        ok('Pestaña Tanda: solo filas de partido y la tanda DEFAULT (activa) abierta', await E("[...document.querySelectorAll('[data-sec=tandas] > .ptfila')].map(f=>f.dataset.tdfila).join()") == '0' and await cp.locator('[data-tdfila="0"].abierta #tdk').count() == 1 and 'Activa' in await cp.text_content('[data-tdfila="0"] .pthead'))
        ok('Las tandas no tienen botones para crear ni borrar', await cp.locator('[data-sec="tandas"] [data-ptdel], [data-sec="tandas"] #ptNuevo').count() == 0)

        # ---- crear partido → su tanda (copia de la DEFAULT) ----
        await tab('pre'); await cp.click('#ptNuevo'); await W(1200)
        p = await ids()
        r = await E(f"(()=>{{const T=__TS(), a=T.tandas['{p[0]}'], b=T.tandas['{p[1]}']; return [Object.keys(T.tandas).length, !!b, b && a.profiles.ent.blocks.length===b.profiles.ent.blocks.length, b && a.profiles.ent.blocks[0].id!==b.profiles.ent.blocks[0].id]}})()")
        ok('Crear partido crea su tanda: copia de la DEFAULT (con bloques propios)', r == [2, True, True, True], r)
        await E(f"(()=>{{const d=__S().partidos[1].datos; Object.assign(d.team1,{{name:'Everton',abbr:'EVE'}}); Object.assign(d.team2,{{name:'Wanderers',abbr:'WAN'}}); __commit();}})()"); await W(500)
        await tab('tanda'); await W(300)
        ok('Pestaña Tanda: solo la tanda del partido activo (las demás no se muestran)', await cp.locator('[data-sec="tandas"] [data-tdfila]').count() == 1 and 'Activa' in await cp.text_content('[data-tdfila="0"] .pthead'))
        await E(f"(UI.tdPartido='{p[1]}', tdElegir())"); await W(500)   # (desde la página solo se ve la del activo; aquí se edita la del partido 2 por dentro)
        ok('Se edita la tanda del partido 2', await E("[tdPid, TT===__TS().tandas[tdPid]]") == [p[1], True])
        ok('Solo la tanda del partido activo sale al aire: el botón está desactivado', await cp.is_disabled('#tdPw') and 'partido activo' in await cp.inner_text('#tdPw'))
        n0 = await E(f"__TS().tandas['{p[0]}'].profiles.ent.blocks.filter(b=>b.on).length")
        await cp.uncheck('#tdList .bl:nth-child(2) input[type=checkbox]'); await W(600)
        r = await E(f"[__TS().tandas['{p[1]}'].profiles.ent.blocks[1].on, __TS().tandas['{p[0]}'].profiles.ent.blocks.filter(b=>b.on).length]")
        ok('Cambiar la tanda del partido 2 no toca la DEFAULT', r == [False, n0], r)
        await cp.click('#tdList .bl:nth-child(2) .nm'); await W(600)
        ok('Tocar un bloque de una tanda no activa: solo lo elige (no sale al aire ni enciende la Vista Previa)', await E("[!!PVW_TANDA, __S().tanda.on]") == [False, False])
        await cp.click('#tdk [data-tds="ed"]'); await cp.click('#tdView'); await W(600); await cp.click('#tdk [data-tds="ctl"]')
        ok('Con el botón Vista Previa: se revisa en la Pre-visualización (con su partido)', await E("[!!PVW_TANDA, PVW_TANDA && PVW_TANDA.pid, __S().tanda.on]") == [True, p[1], False])
        await W(800)
        ok('La tanda de un partido no activo muestra SUS equipos (lista y Pre-visualización)', 'EVE' in await cp.inner_text('#tdList .bl:nth-child(2)') and 'QUI' not in await cp.inner_text('#tdList .bl:nth-child(2)') and 'EVE' in (await cp.frame_locator('#pvf2').locator('#tblocks').inner_text()).upper(), (await cp.frame_locator('#pvf2').locator('#tblocks').inner_text())[:120])
        await E("tdReviewEnd()"); await W(300)

        # ---- duplicar → copia la tanda de ese partido; borrar → se va su tanda ----
        await tab('pre'); await cp.click('[data-ptdup="1"]'); await W(1200)
        p = await ids()
        ok('Duplicar un partido: su tanda es copia de la de ese partido', await E(f"__TS().tandas['{p[2]}'].profiles.ent.blocks[1].on") is False)
        await cp.click('[data-ptdel="2"]'); await W(300)
        if await cp.locator('#dlgSi').count(): await cp.click('#dlgSi')
        else: await cp.click('[data-ptdel="2"]')
        await W(1000)
        r = await E("[__S().partidos.length, Object.keys(__TS().tandas).length, Object.keys(__TS().tandas).every(k=>__S().partidos.some(p=>p.id===k))]")
        ok('Borrar un partido borra su tanda (ninguna tanda queda sin partido)', r == [2, 2, True], r)

        # ---- al aire: la del activo; cambiar de partido con la tanda al aire ----
        await tab('tanda'); await E(f"(UI.tdPartido='{p[0]}', tdElegir())"); await W(400)
        await cp.click('#tdPw'); await W(1500)
        ok('La tanda DEFAULT (partido activo) sale al aire', await E("__S().tanda.on") is True and await ov.evaluate(f"T===TND_conjunto(TC,'').tandas['{p[0]}']"))
        await tab('pre'); await cp.click('[data-ptactivar="1"]'); await W(500)
        ok('Cambiar de partido con la tanda al aire pide confirmación', await cp.locator('.dlgbox').count() == 1 and 'tanda' in (await cp.inner_text('.dlgbox')).lower())
        await cp.click('#dlgSi'); await W(1800)
        ok('Al confirmar: cambia el partido y la tanda se apaga', await E("[__S().partidoActivo, __S().tanda.on]") == [p[1], False])
        ok('OBS usa ahora la tanda del nuevo partido activo', await ov.evaluate(f"T===TND_conjunto(TC,'').tandas['{p[1]}'] && T.profiles.ent.blocks[1].on===false"))

        # ---- contenido en Biblioteca ----
        await tab('bib'); await W(300)
        ok('Datos, Imágenes y Videos están en Biblioteca (y no en Tanda)', await E("[...document.querySelectorAll('[data-panel=bib] section[data-sec]')].map(s=>s.dataset.sec).join()") == 'biblogos,bibdatos,bibimgs,bibvideos,bibper,bibtpl' and await cp.locator('[data-sec="tandas"] [data-sec="bibimgs"], [data-tdfila="global"]').count() == 0)
        await tab('tanda'); await W(300)

        # ---- imágenes nombradas ----
        await W(400)   # (el partido 2 ya es el activo: se ve su tanda)
        j = await E("TT.blocks.findIndex(b=>b.type==='pres')")
        await cp.click('#tdk [data-tds="ed"]'); await cp.select_option('#tdSel', str(j)); await W(400)
        open('/tmp/tn_logo.png', 'wb').write(base64.b64decode(PNG.split(',')[1]))
        await tab('bib'); await W(300); await cp.set_input_files('#bibImgUp', '/tmp/tn_logo.png'); await W(1500); await tab('tanda'); await W(300)
        await cp.locator('#tdFields .imgf .bibpk').first.click(); await W(300); await cp.locator('.bibpick img').first.click(); await W(1500)
        r = await E(f"(()=>{{const v=TT.blocks[{j}].logo||''; const x=(__L().bimg||[]).find(y=>'lib:'+y.id===v); return [v.slice(0,4), !!x, x && x.n]}})()")
        ok('Imagen de la Biblioteca en la tanda: el bloque solo la nombra', r[:2] == ['lib:', True] and r[2] == 'tn_logo', r)
        ok('El bloque nombrado se dibuja con su imagen (panel y OBS)', 'data:image' in await E(f"TND_render(TT.blocks[{j}], __S(), __L())") and 'data:image' in await ov.evaluate(f"TND_render(T.profiles.ent.blocks[{j}], S, L)"))
        ok('La Biblioteca sabe dónde se usa la imagen', 'Tanda' in await E("BibliotecaRecursos.usosDeLogo((__L().bimg||[])[0].src, __S(), __L(), TT, 'lib:'+(__L().bimg||[])[0].id).join()"))
        # marca de agua: también se nombra (lib:id) y OBS la resuelve
        await cp.click('#tdk [data-tds="gen"]'); await W(200); await cp.click('#tdWm .bibpk'); await W(300); await cp.locator('.bibpick img').first.click(); await W(1500)
        ok('Marca de agua: se nombra desde la Biblioteca y OBS la muestra', (await E("TT.g.wm")).startswith('lib:') and (await ov.evaluate("document.getElementById('twm').getAttribute('src')||''")).startswith('data:image'))
        await cp.click('#tdk [data-tds="ctl"]'); await W(200)
        # imagen antigua (copiada dentro del bloque) → pasa a la Biblioteca al abrir el panel
        await E(f"(()=>{{TS.tandas['{p[0]}'].profiles.ent.blocks[0].logo='{PNG[:-4]}AAAA'; tdPublish(true);}})()"); await W(800)
        cp2 = await A.new_page(); cp2.on('pageerror', lambda e: ERRS.append('CP2 ' + str(e)))
        await cp2.goto(U+'/control.html?sala=tn01&nolock&debug'); await cp2.wait_for_timeout(3500)
        r = await cp2.evaluate(f"(()=>{{const v=__TS().tandas['{p[0]}'].profiles.ent.blocks[0].logo; return [v.slice(0,4), (__L().bimg||[]).some(y=>'lib:'+y.id===v)]}})()")
        ok('Imágenes antiguas dentro de la tanda pasan a la Biblioteca (el bloque pasa a nombrarlas)', r == ['lib:', True], r)
        ok('El respaldo guarda todas las tandas', await cp2.evaluate("(()=>{const b=makeBackup(); return !!(b.tanda && b.tanda.tandas && Object.keys(b.tanda.tandas).length===2)})()"))
        await cp2.close()
        # ---- plantillas: se guardan desde el editor y se administran en Biblioteca ----
        await tab('tanda'); await W(300); await cp.click('#tdk [data-tds="ed"]'); await W(200); await cp.click('#tdSaveTpl'); await W(600)
        await tab('bib'); await W(300)
        ok('La plantilla guardada aparece en Biblioteca → Plantillas de tanda', await cp.locator('#bibTpl [data-bibtpldel]').count() == 1 and len(await E("__TS().tpl")) == 1)
        await tab('tanda'); await W(300); await cp.click('#tdk [data-tds="ctl"]'); await cp.click('#tdNew'); await W(300)
        ok('La tanda la ofrece en "Mis plantillas" (sin botón para quitar)', await cp.locator('#tdTpl [data-t="m0"]').count() == 1 and await cp.locator('#tdTpl .tc .x').count() == 0)
        await cp.click('#tdNew'); await tab('bib'); await W(300); await cp.click('[data-bibtpldel="0"]'); await W(600)
        ok('Quitarla en Biblioteca la saca de todas las tandas', len(await E("__TS().tpl")) == 0 and await cp.locator('#bibTpl [data-bibtpldel]').count() == 0)
        ok('Formato anterior (una sola tanda) se entiende como la del DEFAULT', await E("(()=>{const t=TND_fix(TND_EX()); const c=TND_conjunto(t,'x'); return !!c.tandas.x && Array.isArray(c.tpl)})()"))
        ok('Sin errores de JavaScript', not [e for e in ERRS if not e.startswith('DELIVER')], ERRS[:3])
        await b.close()
    print(f'\n{sum(RES)}/{len(RES)} pruebas OK')
asyncio.run(main())
