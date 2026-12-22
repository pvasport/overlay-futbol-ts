"""Pestaña Comentarista: las dos canchas con la Formación del partido al aire y su banca; cambio de jugador con doble toque
(el que entra toma el puesto del que sale) y aviso SUSTITUCIÓN 10 s en el overlay; amarilla y roja por jugador (la roja
con doble toque, lo pasa a la banca expulsado y ya no se puede elegir); el + del Marcador sigue sin jugador; todo vale
con el bloqueo "Partido en curso" y se puede deshacer. También: los nombres nuevos de las pestañas."""
import asyncio, json
src=open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src=src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])','    except Exception as e: ERRS.append("DELIVER "+str(e)[:200])')
ERRS=[]; exec(src)
from playwright.async_api import async_playwright
U='http://localhost:8766'; RES=[]
def ok(n,c,x=''):
    c=bool(c); RES.append(c); print(('OK   ' if c else 'FALLA')+' '+n+(('  -> '+str(x)[:200]) if x and not c else ''))
NOMS=['ARQUERO UNO','DEFENSA DOS','DEFENSA TRES','DEFENSA CUATRO','DEFENSA CINCO','MEDIO SEIS','MEDIO SIETE','MEDIO OCHO','DELANTERO NUEVE','DELANTERO DIEZ','DELANTERO ONCE','MEDIO DOCE']
def xi(f):
    P=[{'num':str(i+1),'name':NOMS[i]} for i in range(12)]
    return {'gk':P[0:1],'def':P[1:5],'mid':P[5:8]+([P[11]] if f=='4-4-2' else [{'num':'','name':''}]),'fwd':P[8:11]}
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        A=await b.new_context(viewport={'width':1400,'height':1800}); await setup(A)
        B=await b.new_context(viewport={'width':1920,'height':1080}); await setup(B)
        ov=await B.new_page(); ov.on('pageerror',lambda e:ERRS.append('OV '+str(e))); await ov.goto(U+'/overlay.html?sala=cm01&debug')
        cp=await A.new_page(); cp.on('pageerror',lambda e:ERRS.append('CP '+str(e))); await cp.goto(U+'/control.html?sala=cm01&debug'); await cp.wait_for_timeout(3000)
        E=cp.evaluate; W=cp.wait_for_timeout
        tabs=await cp.eval_on_selector_all('.tabs [data-tab]','es=>es.map(e=>e.textContent.trim())')
        ok('Pestañas: Pre-Live, OnLive, Comentarista, Tanda, Música, Efectos, Recursos, Sistema', tabs==['📋 Pre-Live','🔴 OnLive','🎙 Comentarista','📺 Tanda','🎵 Música','🎆 Efectos','📚 Recursos','⚙️ Sistema'], tabs)
        # Formación: local 4-3-3 con 2 suplentes, visita 4-4-2 con 1
        await E(f"""(()=>{{const S=__S(); S.team1.name='HURACÁN'; S.team1.formation='4-3-3'; S.team1.xi={json.dumps(xi('4-3-3'))};
          S.team1.subs=[{{num:'12',name:'SUPLENTE DOCE'}},{{num:'13',name:'SUPLENTE TRECE'}}]; S.team1.roster='12 SUPLENTE DOCE - Defensa\\n13 SUPLENTE TRECE - Delantero';
          S.team2.name='ACONCAGUA'; S.team2.formation='4-4-2'; S.team2.xi={json.dumps(xi('4-4-2'))}; S.team2.subs=[{{num:'14',name:'VISITA CATORCE'}}];
          S.show.bug=true; __commit();}})()"""); await W(500)
        await cp.click('.tabs [data-tab="com"]'); await W(500)
        ok('Dos canchas: local a la izquierda y visita a la derecha', await E("(()=>{const a=document.querySelector('[data-cmeq=\"1\"]').getBoundingClientRect(),b=document.querySelector('[data-cmeq=\"2\"]').getBoundingClientRect();return a.left<b.left&&Math.abs(a.top-b.top)<5})()"))
        ok('Cancha con la formación: 11 jugadores con número y nombre (4-3-3 y 4-4-2)', await cp.locator('[data-cmeq="1"] .cmj:not([disabled])').count()==11 and await cp.locator('[data-cmeq="2"] .cmj:not([disabled])').count()==11 and '2' in await cp.inner_text('[data-cmj="1-def0"] b'))
        ok('Nombre en dos líneas: nombre arriba y apellido abajo', [await cp.inner_text(f'[data-cmj="1-def0"] {x}') for x in ('.n1','.n2')]==['DEFENSA','DOS'] and await E("(()=>{const a=document.querySelector('[data-cmj=\"1-def0\"] .n1').getBoundingClientRect(),b=document.querySelector('[data-cmj=\"1-def0\"] .n2').getBoundingClientRect();return b.top>=a.bottom-1})()"))
        ok('Los jugadores de una línea de 4 no se pisan', await E("(()=>{const r=[0,1,2,3].map(i=>document.querySelector('[data-cmj=\"2-mid'+i+'\"]').getBoundingClientRect());return r.every((x,i)=>!i||x.left>=r[i-1].right)})()"))
        y=await E("['fwd0','mid0','def0','gk0'].map(k=>document.querySelector('[data-cmj=\"1-'+k+'\"]').getBoundingClientRect().top)")
        ok('Delanteros arriba, arquero abajo', y==sorted(y), y)
        ok('Banca de suplentes debajo de cada cancha', await cp.locator('[data-cms^="1-"]').count()==2 and await cp.locator('[data-cms^="2-"]').count()==1)
        bx=await E("['1-0','1-1'].map(k=>{const r=document.querySelector('[data-cms=\"'+k+'\"]').getBoundingClientRect();return [Math.round(r.top),Math.round(r.left),Math.round(r.right)]})")
        ok('Banca en dos columnas: los suplentes van en pares', abs(bx[0][0]-bx[1][0])<3 and bx[1][1]>bx[0][2], bx)
        ok('Línea vertical al medio de la banca', 'linear-gradient' in await E("getComputedStyle(document.querySelector('[data-cmeq=\"1\"] .cmsub')).backgroundImage"))
        # vistas previas hacia el costado: solo en Comentarista
        ok('Comentarista: botón para ocultar las vistas hacia el costado', await cp.locator('[data-pvlado]').count()==1 and await cp.is_visible('.colpv'))
        w0=await E("document.querySelector('[data-cmeq=\"1\"]').getBoundingClientRect().width")
        await cp.click('[data-pvlado]'); await W(300)
        w1=await E("document.querySelector('[data-cmeq=\"1\"]').getBoundingClientRect().width")
        ok('Al ocultarlas, las canchas usan todo el ancho', not await cp.is_visible('.colpv') and w1>w0+50, [w0,w1])
        await cp.click('.tabs [data-tab="live"]'); await W(300)
        ok('En las otras pestañas las vistas siguen a la vista y no hay botón', await cp.is_visible('.colpv') and await cp.locator('[data-pvlado]').count()==0)
        await cp.click('.tabs [data-tab="com"]'); await W(300)
        ok('Al volver a Comentarista siguen ocultas (se recuerda)', not await cp.is_visible('.colpv') and await E("PVA_UI.estado.pvLado")==True)
        await cp.click('[data-pvlado]'); await W(300)
        ok('⟨ Vistas las muestra de nuevo', await cp.is_visible('.colpv'))
        # bloqueo "Partido en curso": los cambios del Comentarista igual valen
        await E("(()=>{const S=__S(); S.lock={on:true,at:Date.now()}; __commit();})()"); await W(300)
        await cp.click('[data-cmj="1-def0"]'); await W(200)
        ok('Tocar un jugador abre su menú: los suplentes que pueden entrar y las tarjetas', await cp.locator('[data-cmmenu="1"]').count()==1 and await cp.locator('[data-cmop^="1-s"]').count()==2 and await cp.locator('[data-cmy="1"]').count()==1 and await cp.locator('[data-cmr="1"]').count()==1)
        ok('Cada suplente muestra su posición del plantel', [await cp.inner_text(f'[data-cmop="1-s{i}"] .cmpos') for i in (0,1)]==['Defensa','Delantero'])
        ok('La posición va en gris y más translúcida', await E("(()=>{const c=getComputedStyle(document.querySelector('[data-cmop=\"1-s0\"] .cmpos'));return +c.opacity<1&&c.color==='rgb(138, 143, 152)'})()"))
        await cp.click('[data-cmop="1-s0"]'); await W(200)
        ok('Cambio: el 1.er toque solo pide confirmar', '¿Confirmar?' in await cp.inner_text('[data-cmop="1-s0"]') and await E("__S().team1.xi.def[0].name")=='DEFENSA DOS')
        await W(4300)
        ok('Sin el 2.º toque, a los 4 s vuelve a como estaba', '¿Confirmar?' not in await cp.inner_text('[data-cmop="1-s0"]') and await E("__S().team1.xi.def[0].name")=='DEFENSA DOS')
        await cp.click('[data-cmop="1-s0"]'); await W(150); await cp.click('[data-cmop="1-s0"]'); await W(800)
        ok('Doble toque: el que entra toma el puesto del que sale y el que sale pasa a la banca (con el bloqueo puesto)',
           await E("__S().team1.xi.def[0].name")=='SUPLENTE DOCE' and await E("__S().team1.subs[0].name")=='DEFENSA DOS' and await E("__S().lock.on"), await E("JSON.stringify([__S().team1.xi.def[0],__S().team1.subs])"))
        ok('El menú se cierra y el que salió queda marcado ▼ en la banca', await cp.locator('[data-cmmenu]').count()==0 and 'out' in await cp.get_attribute('[data-cms="1-0"]','class') and '▼' in await cp.inner_text('[data-cms="1-0"]'))
        ok('Overlay: SUSTITUCIÓN EN {equipo}', 'hidden' not in await ov.get_attribute('#subNote','class') and await ov.text_content('#subHead')=='SUSTITUCIÓN EN HURACÁN')
        ok('Overlay: sale con número y nombre, entra con número y nombre',
           [await ov.text_content(x) for x in ('#subOn','#subO','#subIn','#subI')]==['2','DEFENSA DOS','12','SUPLENTE DOCE'])
        col=await ov.evaluate("[getComputedStyle(document.querySelector('#subNote .o i')).borderTopColor,getComputedStyle(document.querySelector('#subNote .i i')).borderBottomColor]")
        ok('Triángulo rojo hacia abajo (sale) y verde hacia arriba (entra)', col==['rgb(227, 32, 42)','rgb(43, 178, 76)'], col)
        ok('La Formación del overlay muestra el cambio', 'SUPLENTE DOCE' in await E("JSON.stringify(__S().team1.xi)"))
        await cp.click('#btnDeshacer'); await W(800)
        ok('Deshacer devuelve el cambio (aunque esté el bloqueo)', await E("__S().team1.xi.def[0].name")=='DEFENSA DOS' and await E("__S().team1.subs[0].name")=='SUPLENTE DOCE')
        await cp.click('[data-cmj="1-def0"]'); await cp.click('[data-cmop="1-s0"]'); await W(150); await cp.click('[data-cmop="1-s0"]'); await W(800)
        await ov.wait_for_timeout(10600)
        ok('El aviso de sustitución dura 10 s', 'hidden' in await ov.get_attribute('#subNote','class'))
        # amarilla desde el Comentarista: con el jugador en el aviso bajo el marcador
        await cp.click('[data-cmj="1-mid0"]'); await cp.click('[data-cmy="1"]'); await W(800)
        ok('Amarilla: suma al contador del equipo y queda en el jugador', await E("__S().team1.yellow")==1 and await E("__S().team1.ply['6|MEDIO SEIS'].y")==1 and await cp.locator('[data-cmj="1-mid0"] .cmy').count()==1)
        ok('Aviso bajo el marcador con número y nombre del jugador', await ov.text_content('#cardTxt')=='TARJETA AMARILLA' and await ov.text_content('#cardTeam')=='· 6 MEDIO SEIS · HURACÁN', await ov.text_content('#cardTeam'))
        await E("document.querySelector('[data-card=\"2,yellow,1\"]').click()"); await W(800)
        ok('Con el + del Marcador el aviso sigue sin jugador', await E("__S().team2.yellow")==1 and await ov.text_content('#cardTeam')=='· ACONCAGUA', await ov.text_content('#cardTeam'))
        # 2.ª amarilla = expulsión (doble toque); suma solo a las amarillas
        await cp.click('[data-cmj="1-mid0"]'); await W(200)
        ok('Con una amarilla, el botón pasa a "2.ª amarilla: expulsión"', '2.ª amarilla' in await cp.inner_text('[data-cmy="1"]'))
        await cp.click('[data-cmy="1"]'); await W(300)
        ok('2.ª amarilla: el 1.er toque solo pide confirmar', '¿Confirmar expulsión?' in await cp.inner_text('[data-cmy="1"]') and await E("__S().team1.yellow")==1 and await E("__S().team1.xi.mid[0].name")=='MEDIO SEIS')
        await cp.click('[data-cmy="1"]'); await W(800)
        ok('Dos amarillas: expulsado, sale de la cancha a la banca', await E("__S().team1.xi.mid[0].name")=='' and await E("__S().team1.subs.some(p=>p.name==='MEDIO SEIS')") and await E("__S().team1.ply['6|MEDIO SEIS'].r")==1 and await E("__S().team1.ply['6|MEDIO SEIS'].y")==2)
        ok('El contador del Marcador suma solo a las amarillas (2 amarillas, 0 rojas)', await E("__S().team1.yellow")==2 and await E("__S().team1.red")==0 and await cp.text_content('#y1')=='2' and await cp.text_content('#r1')=='0')
        ok('En pantalla: EXPULSIÓN EN {equipo}, número y nombre del jugador y "Doble amarilla"', await ov.text_content('#subHead')=='EXPULSIÓN EN HURACÁN' and [await ov.text_content(x) for x in ('#subOn','#subO','#subI')]==['6','MEDIO SEIS','Doble amarilla'] and await ov.get_attribute('#subNote','class')=='exp y2 play', await ov.get_attribute('#subNote','class'))
        ok('Ícono: amarilla detrás de una roja', await ov.evaluate("getComputedStyle(document.querySelector('#subNote .o i')).backgroundColor")=='rgb(227, 32, 42)' and 'rgb(255, 212, 0)' in await ov.evaluate("getComputedStyle(document.querySelector('#subNote .o i')).boxShadow"))
        ok('El expulsado por doble amarilla ya no se puede elegir', await cp.is_disabled('[data-cmj="1-mid0"]') and await E("(()=>{const b=[...document.querySelectorAll('[data-cms^=\"1-\"]')].find(x=>x.textContent.includes('MEDIO SEIS'));return !!b&&b.disabled})()"))
        await cp.click('#btnDeshacer'); await W(800)
        ok('Deshacer devuelve al jugador a su puesto y el contador a 1 amarilla', await E("__S().team1.xi.mid[0].name")=='MEDIO SEIS' and await E("__S().team1.yellow")==1 and await E("__S().team1.ply['6|MEDIO SEIS'].y")==1 and not await E("__S().team1.subs.some(p=>p.name==='MEDIO SEIS')"))
        # roja: doble toque, sale de la cancha a la banca y ya no se puede elegir
        await E("(()=>{const S=__S(); S.show.bug=false; __commit();})()"); await W(400)
        await cp.click('[data-cmj="1-fwd0"]'); await cp.click('[data-cmr="1"]'); await W(300)
        ok('Roja: el 1.er toque solo pide confirmar', '¿Confirmar roja?' in await cp.inner_text('[data-cmr="1"]') and await E("__S().team1.red")==0)
        await cp.click('[data-cmr="1"]'); await W(800)
        ok('Roja confirmada: suma al contador de rojas', await E("__S().team1.red")==1 and await cp.text_content('#r1')=='1')
        ok('En pantalla, aunque el marcador esté oculto: EXPULSIÓN EN {equipo}, el jugador y "Tarjeta roja"', await ov.text_content('#subHead')=='EXPULSIÓN EN HURACÁN' and [await ov.text_content(x) for x in ('#subOn','#subO','#subI')]==['9','DELANTERO NUEVE','Tarjeta roja'] and await ov.get_attribute('#subNote','class')=='exp play')
        ok('El expulsado sale de la cancha (puesto vacío) y pasa a la banca', await E("__S().team1.xi.fwd[0].name")=='' and await cp.is_disabled('[data-cmj="1-fwd0"]') and await E("__S().team1.subs[2].name")=='DELANTERO NUEVE')
        ok('El expulsado ya no se puede elegir', await cp.is_disabled('[data-cms="1-2"]') and 'roja' in await cp.get_attribute('[data-cms="1-2"]','class'))
        await cp.click('[data-cmj="1-mid1"]'); await W(200)
        ok('Ni como suplente para entrar', await cp.locator('[data-cmop^="1-s"]').count()==2 and 'DELANTERO NUEVE' not in await cp.inner_text('[data-cmmenu="1"]'))
        await cp.click('[data-cmmenu="1"] .mini'); await W(200)
        # el que salió puede volver a entrar
        await cp.click('[data-cms="1-0"]'); await W(200)
        ok('Desde la banca: el menú lista a los de la cancha, con el puesto que ocupan', await cp.locator('[data-cmop^="1-c"]').count()==10 and await cp.inner_text('[data-cmop="1-cdef0"] .cmpos')=='Defensa' and await cp.inner_text('[data-cmop="1-cgk0"] .cmpos')=='Arquero')
        await cp.click('[data-cmop="1-cdef0"]'); await W(150); await cp.click('[data-cmop="1-cdef0"]'); await W(800)
        ok('El que salió vuelve a entrar en el mismo puesto y pierde la marca ▼', await E("__S().team1.xi.def[0].name")=='DEFENSA DOS' and not await E("__S().team1.ply['2|DEFENSA DOS'].o") and await E("__S().team1.ply['12|SUPLENTE DOCE'].o")==1)
        ok('La visita no cambió', await E("__S().team2.xi.def[0].name")=='DEFENSA DOS' and await E("__S().team2.subs.length")==1)
        ok('Sin errores de JavaScript', not ERRS, ERRS[:3])
        await b.close()
    print(f'\n{sum(RES)}/{len(RES)} pruebas OK')
asyncio.run(main())
