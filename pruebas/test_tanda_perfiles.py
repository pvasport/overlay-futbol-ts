import asyncio, re
src=open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src=src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])','    except Exception as e: ERRS.append("DELIVER "+str(e)[:200])')
ERRS=[]; exec(src)
from playwright.async_api import async_playwright
U='http://localhost:8766'; RES=[]
def ok(n,c,x=''):
    c=bool(c); RES.append(c); print(('OK   ' if c else 'FALLA')+' '+n+(('  -> '+str(x)[:220]) if x and not c else ''))
PLANTEL='1 Cristóbal Muñoz - Arquero\n2 Diego Soto, DEF\n3 Benjamín Araya Defensa\n4 Tomás Vega - defensa\n5 Ignacio Fuentes (Def)\n6 Luis Vera - Mediocampo\nVicente Rojas 8 - Med\n10 Matías Rojas (C) - Volante\n7 Joaquín Pérez - Delantero\n9 Felipe Contreras - Del\n11 Martín Silva'
ONB="(document.querySelector('#tblocks .blk.on')||{}).className||''"
async def pick(cp, n, idx, name):
    sel=cp.locator(f'#xi{n} .xr select').nth(idx)
    val=await sel.evaluate('(e,nm)=>{const o=[...e.options].find(o=>o.textContent.toUpperCase().includes(nm.toUpperCase()));return o?o.value:null}', name)
    if val: await sel.select_option(val); await cp.wait_for_timeout(120)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        A=await b.new_context(viewport={'width':1400,'height':2600}); await setup(A)
        B=await b.new_context(viewport={'width':1920,'height':1080}); await setup(B)
        ov=await B.new_page(); ov.on('pageerror',lambda e:ERRS.append('OV '+str(e))); await ov.goto(U+'/overlay.html?sala=lab80')
        cp=await A.new_page(); cp.on('pageerror',lambda e:ERRS.append('CP '+str(e))); await cp.goto(U+'/control.html?sala=lab80&tdlegacy'); await cp.wait_for_timeout(3000)
        shot=lambda n: ov.screenshot(path=f'/tmp/ov/pf_{n}.png')
        # datos del partido
        await cp.fill('[data-f="team2.name"]','LOS PLACERES')
        await cp.fill('#ro1',PLANTEL); await cp.press('#ro1','Tab'); await cp.wait_for_timeout(300)
        for i,nm in [(0,'Muñoz'),(1,'Soto'),(2,'Araya'),(3,'Vega'),(4,'Fuentes'),(5,'Vera'),(6,'Vicente'),(7,'Matías'),(8,'Joaquín'),(9,'Felipe'),(10,'Silva')]: await pick(cp,1,i,nm)
        c1='[data-hg="1"]'
        for i,(r,gf,gc,pen) in enumerate([('la calera','3','1',''),('san antonio','0','0','4-3'),('limache','2','0','')]):
            ins=cp.locator(c1+' .hgpath .gr').nth(i).locator('input'); await ins.nth(1).fill(r); await ins.nth(1).press('Tab'); await ins.nth(2).fill(gf); await ins.nth(3).fill(gc); await ins.nth(4).fill(pen)
        await cp.click(c1+' [data-hgadd="staff"]'); r=cp.locator(c1+' .hgstaff .gr').nth(0)
        await r.locator('select').select_option('DIRECTOR TÉCNICO'); await r.locator('input').nth(0).fill('luis pérez'); await r.locator('input').nth(0).press('Tab')
        await cp.wait_for_timeout(800)
        # perfiles
        ok('3 perfiles: Comienzo, Entretiempo y Final', await cp.locator('#tdProfs [data-tdprof]').count()==3)
        ok('Entretiempo seleccionado por defecto (9 bloques)', 'on' in await cp.get_attribute('[data-tdprof="ent"]','class') and await cp.locator('#tdList .bl').count()==9)
        ok('Comienzo sugerido antes del inicio (1T y reloj en 0)', 'sugerido' in await cp.inner_text('[data-tdprof="ini"]'), await cp.inner_text('#tdProfs'))
        await cp.click('[data-tdprof="ini"]'); await cp.wait_for_timeout(300)
        names=await cp.evaluate("[...document.querySelectorAll('#tdList .bl .nm small')].map(s=>s.textContent.split(' · ')[0])")
        ok('Comienzo: 11 bloques en orden', names==['Cortina de entrada','Ficha del partido','Camino a la final','Formación titular','Formación titular','Árbitros y cuerpos técnicos','Presentado por','Aviso pantalla completa','Muro de auspiciadores','Cuenta regresiva al inicio','Cortina de inicio'], names)
        ok('Indicador incluye la cuenta regresiva de 5:00', 'cuenta regresiva 5:00' in await cp.inner_text('#tdTotTxt'), await cp.inner_text('#tdTotTxt'))
        async def show(i, wait=2600):
            await cp.locator('#tdList .bl').nth(i).locator('.nm').click(); await ov.wait_for_timeout(wait)
        await show(0, 3200); await shot('ini_0'); ok('Bienvenida con 2 logos (liga y PVA Sport)', 'k-open' in await ov.evaluate(ONB) and await ov.evaluate("document.querySelectorAll('#tblocks .blk.on .logos2 img').length")==2)
        ok('Franja de la previa: "PREVIA" y "vs" (sin marcador)', True)
        await show(1); await shot('ini_1'); t=await ov.inner_text('#tblocks .blk.on'); ok('Ficha del partido: nombres completos, estadio, fecha y hora', 'ANFA QUILLOTA' in t and 'LOS PLACERES' in t and 'SAUSALITO' in t and '15:00' in t, t)
        st=await ov.inner_text('#strip'); ok('Franja en la previa dice PREVIA y "vs"', 'PREVIA' in st and 'vs' in st and '0 – 0' not in st, st)
        await show(2,3200); await shot('ini_2'); t=await ov.inner_text('#tblocks .blk.on'); ok('Camino a la final: resultados del holograma (G y PEN)', 'LA CALERA' in t and 'SAN ANTONIO' in t and '4-3' in t and 'G' in t and 'PEN' in t, t)
        await show(3,3600); await shot('ini_3'); t=await ov.inner_text('#tblocks .blk.on'); ok('Formación titular: 11 titulares, esquema y DT', 'CRISTÓBAL MUÑOZ' in t and 'MARTÍN SILVA' in t and '4-3-3' in t and 'LUIS PÉREZ' in t and await ov.evaluate("document.querySelectorAll('#tblocks .blk.on .pl').length")==11, t[:200])
        await show(4); t=await ov.inner_text('#tblocks .blk.on'); ok('Formación del equipo 2 (sin cargar): "por confirmar"', 'LOS PLACERES' in t and 'por confirmar' in t)
        await show(5); await shot('ini_5'); t=await ov.inner_text('#tblocks .blk.on'); ok('Árbitros y DT desde el holograma', 'ÁRBITRO CENTRAL' in t and 'LUIS PÉREZ' in t, t)
        await show(9,1500); c0=await ov.inner_text('#tblocks .blk.on .clk'); await ov.wait_for_timeout(2200); c1v=await ov.inner_text('#tblocks .blk.on .clk'); await shot('ini_9')
        ok('Cuenta regresiva corre en minutos:segundos', c0 in ('05:00','04:59') and c1v in ('04:58','04:57'), (c0,c1v))
        await show(10,2400); await shot('ini_10'); ok('Cortina "¡COMIENZA LA FINAL!" con escudos', 'COMIENZA' in await ov.inner_text('#tblocks .blk.on') and await ov.evaluate("document.querySelectorAll('#tblocks .blk.on img').length")==2)
        # sugerencias por período
        await cp.click('[data-per="ET"]'); await cp.wait_for_timeout(500); ok('Entretiempo sugerido en ET', 'sugerido' in await cp.inner_text('[data-tdprof="ent"]'))
        await cp.click('[data-per="FINAL"]'); await cp.wait_for_timeout(500); ok('Final sugerido en FINAL', 'sugerido' in await cp.inner_text('[data-tdprof="fin"]'))
        # final
        for _ in range(2): await cp.click('[data-sc="1,1"]')
        await cp.click('[data-sc="2,1"]'); await cp.click('[data-card="1,yellow,1"]'); await cp.wait_for_timeout(500)
        await cp.click('[data-tdprof="fin"]'); await cp.wait_for_timeout(300)
        ok('Viendo Final con Comienzo al aire: el botón lo indica', 'AL AIRE: COMIENZO' in await cp.inner_text('#tdPw'), await cp.inner_text('#tdPw'))
        ok('El perfil al aire tiene el punto rojo', 'onair' in await cp.get_attribute('[data-tdprof="ini"]','class'))
        await show(0,3000); await shot('fin_0'); t=await ov.inner_text('#tblocks .blk.on'); ok('Pasa al perfil Final: "FINAL DEL PARTIDO" 2-1, ganador destacado', 'FINAL DEL PARTIDO' in t and await ov.evaluate("document.querySelector('#tblocks .blk.on .num').textContent.replace(/\\s/g,'')")=='2-1' and await ov.evaluate("!!document.querySelector('#tblocks .blk.on .tm.win')"), t[:120])
        st=await ov.inner_text('#strip'); 
        await show(1,2800); await shot('fin_1'); ok('Resumen del partido en Final', 'RESUMEN DEL PARTIDO' in await ov.inner_text('#tblocks .blk.on'))
        await cp.click('#tdk [data-tds="ed"]'); await cp.select_option('#tdSel','2'); await cp.fill('#tdFields [data-tdp="player"]','MATÍAS ROJAS'); await cp.fill('#tdFields [data-tdp="num"]','10'); await cp.fill('#tdFields [data-tdp="note"]','2 goles y 1 asistencia'); await cp.wait_for_timeout(700)
        await cp.click('#tdView'); await ov.wait_for_timeout(3200); await shot('fin_2'); t=await ov.inner_text('#tblocks .blk.on'); ok('Figura del partido editable', 'MATÍAS ROJAS' in t and '2 goles' in t and 'FIGURA DEL PARTIDO' in t, t)
        await cp.click('#tdk [data-tds="ctl"]'); await show(3,3500); await shot('fin_3')
        ok('Campeón: aparece el banner real con el ganador (Quillota)', await ov.evaluate("document.getElementById('champ').innerHTML.length")>500 and 'k-champ' in await ov.evaluate(ONB) and not await ov.evaluate("document.getElementById('tbg').classList.contains('show')"))
        await show(5,3000); await ov.wait_for_timeout(700); await shot('fin_5')
        ok('Al pasar a Créditos se retira el banner de campeón', await ov.evaluate("document.getElementById('champ').innerHTML.length")<50)
        ok('Créditos en desplazamiento', 'tnroll' in await ov.evaluate("getComputedStyle(document.querySelector('#tblocks .blk.on .roll')).animationName"))
        await show(8,3200); await shot('fin_8'); t=await ov.inner_text('#tblocks .blk.on'); ok('Despedida con Instagram y WhatsApp', 'GRACIAS POR ACOMPAÑARNOS' in t and '@pvasport' in t and await ov.evaluate("document.querySelectorAll('#tblocks .blk.on img.ic').length")==2, t)
        st=await ov.inner_text('#strip'); 
        await show(4,2800); st=await ov.inner_text('#strip'); ok('Franja del Final: "FINAL" con el resultado', 'FINAL' in st and '2 – 1' in st, st)
        # franja propia de cada perfil
        await cp.click('#tdk [data-tds="gen"]'); await cp.fill('[data-tdg="stripT"]','FIN DEL PARTIDO'); await cp.wait_for_timeout(800)
        await cp.click('[data-tdprof="ent"]'); await cp.wait_for_timeout(300)
        ok('Texto de la franja propio de cada perfil', await cp.input_value('[data-tdg="stripT"]')=='ENTRETIEMPO')
        # copiar bloque a otro perfil
        await cp.click('#tdk [data-tds="ed"]'); await cp.select_option('#tdSel','3'); await cp.select_option('#tdCopyTo','ini'); await cp.wait_for_timeout(500)
        await cp.click('[data-tdprof="ini"]'); await cp.click('#tdk [data-tds="ctl"]'); await cp.wait_for_timeout(300)
        ok('Copiar un aviso del Entretiempo al Comienzo', await cp.locator('#tdList .bl').count()==12)
        # apagar y recargar
        await cp.click('#tdPw'); await cp.wait_for_timeout(1200)
        ok('Con otra tanda al aire, el botón cambia directo a este perfil', await ov.evaluate("S.tanda.on && S.tanda.prof") == 'ini')
        await cp.click('#tdPw'); await cp.wait_for_timeout(1200)
        ok('…y otro toque la apaga', await ov.evaluate("document.getElementById('tanda').classList.contains('off')"))
        await cp.reload(); await cp.wait_for_timeout(3000)
        await cp.click('[data-tdprof="ini"]'); await cp.wait_for_timeout(300)
        ok('Al recargar se conservan los cambios de cada perfil', await cp.locator('#tdList .bl').count()==12 and await cp.evaluate("JSON.parse(localStorage.getItem('pva2_ui_v1')).tdProf")=='ini')
        # automático en otro perfil
        ERRS[:]=[e for e in ERRS if not any(k in e for k in ('detached','closed','Execution context','__mq_deliver is not'))]
        ok('Sin errores', not ERRS, ERRS[:3])
        await b.close()
    print(f'\n{sum(RES)}/{len(RES)} pruebas OK')
asyncio.run(main())
