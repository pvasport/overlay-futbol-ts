import asyncio, random, time
src=open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src=src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])','    except Exception as e: ERRS.append("DELIVER "+str(e)[:200])')
ERRS=[]; exec(src)
from playwright.async_api import async_playwright
U='http://localhost:8766'; RES=[]
def ok(n,c,x=''):
    c=bool(c); RES.append(c); print(('OK   ' if c else 'FALLA')+' '+n+(('  -> '+str(x)[:220]) if x and not c else ''))
OVS="""()=>{const on=[...document.querySelectorAll('#tblocks .blk.on')].map(e=>e.className.match(/k-(\\w+)/)[1]+':'+e.dataset.id);
 return {on, off:document.getElementById('tanda').classList.contains('off'), n:document.querySelectorAll('#tblocks .blk').length, strip:document.getElementById('strip').classList.contains('show')}}"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        A=await b.new_context(viewport={'width':1400,'height':2400}); await setup(A)
        B=await b.new_context(viewport={'width':1920,'height':1080}); await setup(B)
        ov=await B.new_page(); ov.on('pageerror',lambda e:ERRS.append('OV '+str(e))); await ov.goto(U+'/overlay.html?sala=lab20')
        cp=await A.new_page(); cp.on('pageerror',lambda e:ERRS.append('CP '+str(e))); cp.on('dialog',lambda d:(ERRS.append('DIALOG '+d.message),asyncio.ensure_future(d.dismiss())))
        await cp.goto(U+'/control.html?sala=lab20&tdlegacy'); await cp.wait_for_timeout(3000)
        ok('Pestaña "📺 Tanda" en el panel', await cp.locator('.tabs [data-tab="tanda"]').count()==1)
        ok('Lista con los 9 bloques de ejemplo', await cp.locator('#tdList .bl').count()==9)
        s=await ov.evaluate(OVS); ok('El overlay recibe la tanda (apagada)', s['n']==9 and s['off'], s)
        # sincronía de nombres y marcador
        await cp.fill('[data-f="team2.name"]','LOS PLACERES'); await cp.click('[data-goal="1"]'); await cp.wait_for_timeout(300)
        await cp.locator('#gList1 input').nth(1).fill('JUAN PÉREZ') if await cp.locator('#gList1 input').count()>1 else None
        await cp.locator('#gList1 input').nth(0).fill('23') if await cp.locator('#gList1 input').count()>0 else None
        await cp.click('[data-card="1,yellow,1"]'); await cp.click('[data-card="1,yellow,1"]'); await cp.click('[data-card="2,red,1"]'); await cp.click('[data-card="2,yellow,1"]')
        await cp.wait_for_timeout(800)
        # mostrar el resumen (bloque 2)
        await cp.locator('#tdList .bl').nth(1).locator('.nm').click(); await ov.wait_for_timeout(2500)
        s=await ov.evaluate(OVS); ok('Clic en "Resumen" lo pone al aire en el overlay', s['on'] and s['on'][0].startswith('res') and not s['off'], s)
        res=await ov.inner_text('#tb-1')
        ok('Resumen: nombres completos del marcador global', 'ANFA QUILLOTA' in res and 'LOS PLACERES' in res, res)
        ok('Resumen: marcador 1 - 0 heredado', await ov.inner_text('#tb-1 .num')=='1 - 0')
        ok('Resumen: goleador con minuto', "23' JUAN PÉREZ" in res, res)
        c1=' '.join((await ov.inner_text('#tb-1 .col:nth-child(1) .crd')).split()); c2=' '.join((await ov.inner_text('#tb-1 .col:nth-child(2) .crd')).split())
        ok('Tarjetas equipo 1: amarillas antes que rojas', c1.startswith('2 amarillas') and '0 rojas' in c1, c1)
        ok('Tarjetas equipo 2: 1 amarilla, 1 roja', '1 amarilla' in c2 and '1 roja' in c2 and c2.index('amarilla')<c2.index('roja'), c2)
        ok('Sin abreviaturas en el resumen', 'QUI' not in res.replace('QUILLOTA','') and 'AFLP' not in res, res)
        await ov.screenshot(path='/tmp/ov/tanda_res.png')
        # cambios en vivo
        await cp.click('[data-sc="2,1"]'); await cp.fill('[data-f="team1.name"]','QUILLOTA SUB 17'); await ov.wait_for_timeout(1500)
        ok('Cambio de marcador y nombre se ven al instante en el resumen', await ov.inner_text('#tb-1 .num')=='1 - 1' and 'QUILLOTA SUB 17' in await ov.inner_text('#tb-1'))
        await cp.fill('[data-f="team1.name"]','ANFA QUILLOTA'); await cp.wait_for_timeout(400)
        # franja
        await cp.locator('#tdList .bl').nth(2).locator('.nm').click(); await ov.wait_for_timeout(1800)
        st=await ov.inner_text('#strip'); s=await ov.evaluate(OVS)
        ok('Franja: marcador heredado con nombres completos', s['strip'] and 'ANFA QUILLOTA' in st and 'LOS PLACERES' in st and '1 – 1' in st, st)
        ok('General: ya no existe el campo manual del marcador', await cp.locator('[data-tdg="stripS"]').count()==0)
        # cortina de salida: escudos de los equipos
        srcs=await ov.evaluate("[...document.querySelectorAll('#tb-8 img')].map(i=>i.getAttribute('src'))")
        ok('Cortina de salida usa los escudos del marcador', len(srcs)==2 and all(srcs), srcs)
        # intercambiar equipos
        await cp.click('#swap'); await cp.wait_for_timeout(1200)
        ok('Intercambiar equipos actualiza el resumen', (await ov.text_content('#tb-1 .tm b')).startswith('LOS PLACERES'))
        await cp.click('#swap'); await cp.wait_for_timeout(1000)
        # editar texto de un bloque
        await cp.click('#tdk [data-tds="ed"]'); await cp.select_option('#tdSel','3'); await cp.wait_for_timeout(300)
        await cp.fill('#tdFields [data-tdp="head"]','PROMO\nFAMILIAR'); await cp.fill('#tdFields [data-tdp="price"]','$9.990'); await cp.wait_for_timeout(1200)
        ok('Editar un aviso llega al overlay', 'FAMILIAR' in await ov.text_content('#tb-3 .h') and '$9.990' in await ov.text_content('#tb-3 .tag'))
        await cp.click('.tabs [data-tab="bib"]'); await cp.wait_for_timeout(300); await cp.set_input_files('#bibImgUp','/tmp/test_logo.png'); await cp.wait_for_timeout(1500); await cp.click('.tabs [data-tab="tanda"]'); await cp.wait_for_timeout(300)   # (las imágenes se suben en Biblioteca)
        await cp.locator('#tdFields [data-tdp="img"] .bibpk').click(); await cp.wait_for_timeout(300); await cp.locator('.bibpick img').first.click(); await cp.wait_for_timeout(1500)
        src=await ov.get_attribute('#tb-3 .pic img','src') or ''
        ok('Foto de la Biblioteca: llega al overlay como WebP liviana', src.startswith('data:image/webp'), src[:30])
        # manual: siguiente / anterior
        await cp.click('#tdk [data-tds="ctl"]')
        await cp.click('#tdNext'); await ov.wait_for_timeout(1300); s=await ov.evaluate(OVS); ok('Siguiente', s['on'] and s['on'][0].startswith('avA'), s)
        await cp.click('#tdPrev'); await ov.wait_for_timeout(1300); s=await ov.evaluate(OVS); ok('Anterior', s['on'] and s['on'][0].startswith('pres'), s)
        # automático con duraciones cortas
        await cp.evaluate("""()=>{}""")
        await cp.click('#tdk [data-tds="ed"]')
        for i in range(9):
            await cp.select_option('#tdSel',str(i))
            if i==8: ok('Cortina de salida: la duración la fija su campo (no se edita aparte)', await cp.is_disabled('#tdDur')); await cp.fill('#tdFields [data-tdp="secs"]','3')
            else: await cp.fill('#tdDur','2')
        await cp.wait_for_timeout(800); await cp.click('#tdk [data-tds="ctl"]')
        await cp.locator('#tdList .bl').nth(4).locator('input').uncheck(); await cp.wait_for_timeout(500)
        await cp.click('#tdPw'); await cp.wait_for_timeout(1500)   # apagar
        await cp.click('[data-tdmode="auto"]'); await cp.click('#tdPw'); 
        seen=[]; t0=time.time()
        while time.time()-t0<35:
            s=await ov.evaluate(OVS)
            if s['on']:
                ty=s['on'][0].split(':')[0]
                if not seen or seen[-1]!=ty: seen.append(ty)
            if s['off'] and seen: break
            await ov.wait_for_timeout(150)
        ok('Automático recorre los bloques en orden y salta el desactivado', seen==['open','res','pres','avA','avC','promo','tor','close'], seen)
        await cp.wait_for_timeout(1200)
        ok('Al terminar la cuenta se apaga sola (overlay y panel)', (await ov.evaluate(OVS))['off'] and 'APAGADA' in await cp.inner_text('#tdPw'))
        # segundo overlay abierto a mitad de la secuencia: muestra el mismo bloque
        await cp.click('#tdPw'); await cp.wait_for_timeout(4500)
        C=await b.new_context(viewport={'width':1920,'height':1080}); await setup(C)
        ov2=await C.new_page(); ov2.on('pageerror',lambda e:ERRS.append('OV2 '+str(e))); await ov2.goto(U+'/overlay.html?sala=lab20'); await ov2.wait_for_timeout(1500)
        same=False
        for _ in range(20):
            a1=(await ov.evaluate(OVS))['on']; a2=(await ov2.evaluate(OVS))['on']
            if a1 and a1==a2: same=True; break
            await ov.wait_for_timeout(150)
        ok('Dos overlays (OBS y vista previa) muestran el mismo bloque', same, (a1,a2))
        await cp.click('#tdPw'); await cp.wait_for_timeout(1200); await cp.click('[data-tdmode="manual"]')
        # plantilla + borrar
        n0=await cp.locator('#tdList .bl').count()
        await cp.click('#tdNew'); await cp.click('#tdTpl [data-t="b2"]'); await cp.wait_for_timeout(800)
        ok('Nuevo bloque desde plantilla (marco en L)', await cp.locator('#tdList .bl').count()==n0+1 and await ov.evaluate("document.querySelectorAll('#tblocks .blk').length")==n0+1)
        await cp.click('#tdk [data-tds="ctl"]'); last=cp.locator('#tdList .bl').nth(n0)
        await last.locator('.del').click(); await last.locator('.yes').click(); await cp.wait_for_timeout(900)
        ok('Eliminar el bloque nuevo (panel y overlay)', await cp.locator('#tdList .bl').count()==n0 and await ov.evaluate("document.querySelectorAll('#tblocks .blk').length")==n0)
        # bloque al aire se mantiene al reordenar
        await cp.locator('#tdList .bl').nth(5).locator('.nm').click(); await ov.wait_for_timeout(1500)
        before=(await ov.evaluate(OVS))['on']
        await cp.locator('#tdList .bl').nth(2).locator('.dn').click(); await cp.locator('#tdList .bl').nth(0).locator('.dn').click(); await ov.wait_for_timeout(1200)
        after=(await ov.evaluate(OVS))['on']
        ok('Reordenar no interrumpe el bloque al aire', before==after and len(after)==1, (before,after))
        cur=await cp.evaluate("[...document.querySelectorAll('#tdList .bl')].findIndex(r=>r.classList.contains('cur'))")
        ok('La lista del panel marca el bloque al aire', cur==5, cur)
        # respaldo incluye la tanda
        bk=await cp.evaluate("JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>k.startsWith('pva2_bk_'))||'{}'))")
        ok('El respaldo local incluye la tanda', bool(bk) and 'tanda' in bk and len(list(bk['tanda']['tandas'].values())[0]['profiles']['ent']['blocks'])==n0, list(bk.keys()) if bk else bk)
        # recarga del overlay en plena tanda
        await ov.reload(); await ov.wait_for_timeout(2500); s=await ov.evaluate(OVS)
        ok('Recargar OBS en plena tanda vuelve al mismo bloque', s['on']==after, (s['on'],after))
        await ov.screenshot(path='/tmp/ov/tanda_live.png')
        await cp.click('#tdPw'); await cp.wait_for_timeout(1200)
        ok('Apagar', (await ov.evaluate(OVS))['off'])
        ok('"Durante el partido" sigue funcionando (marcador visible)', await ov.is_visible('#bug'))
        await cp.click('.tabs [data-tab="tanda"]'); await cp.wait_for_timeout(300)
        await cp.screenshot(path='/tmp/ov/tanda_panel.png', full_page=False)
        M=await b.new_context(viewport={'width':390,'height':844}); await setup(M, ui_open=False)
        ph=await M.new_page(); await ph.goto(U+'/control.html?sala=lab20&tdlegacy'); await ph.wait_for_timeout(2000); await ph.click('.tabs [data-tab="tanda"]'); await ph.wait_for_timeout(500)
        ok('Celular: pestaña Tanda sin desbordar', await ph.evaluate('document.documentElement.scrollWidth')<=392, await ph.evaluate('document.documentElement.scrollWidth'))
        await ph.screenshot(path='/tmp/ov/tanda_phone.png')
        ERRS[:]=[e for e in ERRS if 'detached' not in e and not (e.startswith('DELIVER') and 'context was destroyed' in e)]   # recargas a propósito: el simulador de MQTT pierde la página vieja
        ok('Sin errores de JavaScript ni ventanas emergentes', not ERRS, ERRS[:3])
        await b.close()
    print(f'\n{sum(RES)}/{len(RES)} pruebas OK')
asyncio.run(main())
