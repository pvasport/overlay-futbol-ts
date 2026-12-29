# Formación en estadio 3D: ajustes, fotos por jugador, mando al aire (pausar, siguiente línea, cierre), cortinas y
# cambios en vivo. Dos páginas (panel y OBS) con el MQTT simulado.
import asyncio, os, time
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src=src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])','    except Exception as e: ERRS.append("DELIVER "+str(e)[:200])')
ERRS=[]; exec(src)
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw
U='http://localhost:8766'; RES=[]
def ok(n,c,x=''):
    RES.append(bool(c)); print(('OK   ' if c else 'FALLA')+' '+n+(('  -> '+str(x)) if x or not c else ''))
D='/tmp/a3d'; os.makedirs(D,exist_ok=True)
def cara(f, rgb, fondo=None):
    im=Image.new('RGBA',(600,760),fondo or (0,0,0,0)); d=ImageDraw.Draw(im); d.ellipse((190,90,410,370),fill=(222,176,140,255)); d.rounded_rectangle((80,400,520,900),80,fill=rgb+(255,))
    (im if f.endswith('png') else im.convert('RGB')).save(D+'/'+f)
cara('10.png',(240,200,20)); cara('7-perez.jpg',(20,60,200),(90,140,90,255)); cara('99.png',(9,9,9))
PLANTEL='1 Cristóbal Muñoz - Arquero\n2 Diego Soto - Defensa\n3 Benjamín Araya - Defensa\n4 Tomás Vega - Defensa\n5 Ignacio Fuentes - Defensa\n6 Luis Vera - Mediocampo\n8 Vicente Rojas - Mediocampo\n10 Matías Rojas (C) - Mediocampo\n7 Joaquín Pérez - Delantero\n9 Felipe Contreras - Delantero\n11 Martín Silva - Delantero'
ST='window.A3D ? A3D.estado() : null'
async def hasta(pg, cond, ms=45000):
    t0=time.time(); s=None
    while (time.time()-t0)*1000<ms:
        s=await pg.evaluate(ST)
        if s and cond(s): return s
        await pg.wait_for_timeout(120)
    return s
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        A=await b.new_context(viewport={'width':1400,'height':2600}); await setup(A)
        B=await b.new_context(viewport={'width':1920,'height':1080}); await setup(B)
        ov=await B.new_page(); ov.on('pageerror',lambda e:ERRS.append('OV '+str(e))); await ov.goto(U+'/overlay.html?sala=est3d&preview')
        cp=await A.new_page(); cp.on('pageerror',lambda e:ERRS.append('CP '+str(e))); await cp.goto(U+'/control.html?sala=est3d'); await cp.wait_for_timeout(2500)
        clic=lambda s: cp.evaluate("s=>document.querySelector(s).click()", s)
        ok('Sin elegir la vista 3D: sin mando ni ajustes', await cp.locator('[data-m3d]').count()==0 and await cp.locator('[data-l3]').count()==0 and not await ov.evaluate('!!window.A3D'))
        await cp.evaluate("""t=>{ S.team1.roster=t; const p=parseRoster(t).starters; ensureXI(S.team1); let i=0; for(const [k,c] of [['gk',1],['def',4],['mid',3],['fwd',3]]) for(let j=0;j<c;j++) S.team1.xi[k][j]={num:p[i].num,name:p[i++].name};
          S.team2.xi=structuredClone(S.team1.xi); elegirEquipo(S.team1,EQUIPOS_INCLUIDOS.find(x=>x.n==='Tranque Vergara')); elegirEquipo(S.team2,EQUIPOS_INCLUIDOS.find(x=>x.n==='Juventud Cantera')); commit(); }""", PLANTEL)
        await clic('[data-lumode="3d"]'); await cp.wait_for_timeout(500)
        ok('Vista Estadio 3D: ajustes, fotos y cortinas', await cp.locator('[data-l3]').count()==7 and await cp.locator('[data-fj3]').count()==2 and await cp.locator('[data-m3="c0"]').count()>=1 and await cp.locator('[data-m3="pausar"]').count()==0)
        # fotos
        await cp.set_input_files('[data-f3v="1"]',[D+'/10.png',D+'/7-perez.jpg',D+'/99.png']); await cp.wait_for_timeout(1500)
        f=await cp.evaluate("[L['jug:TRANQUE VERGARA|MATIAS ROJAS#'],L['jug:TRANQUE VERGARA|JOAQUIN PEREZ#'],Object.keys(L).filter(k=>k.startsWith('jug:')).length]")
        ok('Varias fotos: cada una a su número (el que no existe se avisa), y sabe cuál viene sin fondo', f==['1,0,1','1,0,0',4], f)
        ok('Foto liviana', await cp.evaluate("L['jug:TRANQUE VERGARA|MATIAS ROJAS'].length")<60000)
        # al aire
        await cp.click('#tLu1', click_count=2); s=await hasta(ov, lambda s: s['n']==1 and s['t']>.8)
        ok('Local al aire: 1-4-3-3, dos fotos, sin la formación clásica', s and s['tarjetas']==[1,4,3,3] and s['fotos']==2 and not await ov.is_visible('#lineup'), s)
        ok('Colores del escudo', int(s['pal']['medio'][5:7],16)>150 and int(s['pal']['acento'][1:3],16)>180 and s['nombres'][7]=='MATÍAS ROJAS', [s['pal'][k] for k in ('base','medio','claro','acento')])
        ok('Parte desde el comienzo (sin saltarse la cortina)', s['t']<3.2, s['t'])
        s=await hasta(ov, lambda s: s['t']>3.2)
        ok('El marcador se oculta bajo la cabecera', await ov.evaluate("document.body.classList.contains('a3d')"))
        await clic('[data-m3="pausar"]'); await cp.wait_for_timeout(300)
        s=await hasta(ov, lambda s: s['t'] in (4.5,6.5,8.5)); t1=s['t']; await ov.wait_for_timeout(1500); s=await ov.evaluate(ST)
        ok('Pausar: termina de entrar la línea y espera', t1 in (4.5,6.5,8.5) and s['t']==t1, (t1,s['t']))
        await cp.wait_for_timeout(1200); await clic('[data-m3="linea"]'); s=await hasta(ov, lambda s: s['t']>=t1+2); await ov.wait_for_timeout(1200); s=await ov.evaluate(ST)
        ok('Siguiente línea: entra una y vuelve a esperar', s['t']==t1+2, (t1,s['t']))
        await ov.screenshot(path=D+'/pausa.png')
        # cambio al aire
        n0=await ov.evaluate("A3D.estado().nombres.length"); await cp.evaluate("S.team1.xi.gk[0]={num:'12',name:'PEDRO DÍAZ'}; commit()"); s=await hasta(ov, lambda s: s['nombres'][0]=='PEDRO DÍAZ', 8000)
        ok('Cambiar un titular al aire: se actualiza en su lugar, sin volver a empezar', s['nombres'][0]=='PEDRO DÍAZ' and s['t']==t1+2, s['t'])
        await clic('[data-m3="seguir"]'); s=await hasta(ov, lambda s: s['t']>13)
        ok('Que siga sola: llega al equipo completo y se queda', s['t']>13 and not s['cierre'])
        await cp.wait_for_timeout(1200); ok('Equipo completo: solo queda el cierre', await cp.locator('[data-m3="linea"]').count()==0 and await cp.locator('[data-m3="cierre"]').count()>=1)
        await ov.screenshot(path=D+'/completa.png')
        # overlay que se abre (o recarga) con la formación al aire
        o2=await B.new_page(); o2.on('pageerror',lambda e:ERRS.append('OV2 '+str(e))); await o2.goto(U+'/overlay.html?sala=est3d&preview'); s=await hasta(o2, lambda s: s['n']==1)
        ok('OBS recargado: muestra el equipo completo, sin repetir la entrada', s and s['t']>12, s and s['t']); await o2.close()
        # otro equipo directo, y cierre
        await cp.click('#tLu2', click_count=2); s=await hasta(ov, lambda s: s['n']==2)
        ok('Cambio directo al otro equipo, con sus colores', s['n']==2 and s['pal']['base']=='#121214', [s['pal'][k] for k in ('base','medio','claro','acento')])
        await hasta(ov, lambda s: s['t']>3.5); await clic('[data-m3="cierre"]'); s=await hasta(ov, lambda s: s['cierre'], 6000)
        ok('Cierre con logo', s['cierre'] and await cp.evaluate('S.show.lineup')==0); s=await hasta(ov, lambda s: s['n']==0 and not s['corre'], 15000)
        ok('Al terminar no queda nada dibujándose y vuelve el marcador', not s['corre'] and await ov.evaluate("document.getElementById('a3d').style.display")=='none' and not await ov.evaluate("document.body.classList.contains('a3d')"), s)
        for k in ('c0','c1'):
            await clic(f'[data-m3="{k}"]'); s=await hasta(ov, lambda s: s['cort'], 6000); ok('Cortina suelta '+k, s['cort']); await ov.wait_for_timeout(900); await ov.screenshot(path=f'{D}/{k}.png'); await hasta(ov, lambda s: not s['cort'], 15000)
        # liviano sobre la cámara
        await cp.evaluate("S.lu3d=Object.assign({},S.lu3d,{f:'camara',t:'placa',c:'diagonal'}); S.lite=true; S.team1.formation='4-4-2'; S.team1.xi.mid[3]=S.team1.xi.fwd[2]; commit()"); await cp.click('#tLu1', click_count=2); s=await hasta(ov, lambda s: s['t']>13.5)
        a=await ov.evaluate("(()=>{const c=document.getElementById('a3d'),x=document.createElement('canvas');x.width=x.height=4;const g=x.getContext('2d');g.drawImage(c,0,c.height*.5,4,4,0,0,4,4);return g.getImageData(0,0,1,1).data[3]})()")
        ok('Tu cámara: 4-4-2, fondo transparente', s['tarjetas']==[1,4,4,2] and s['fondo']=='nada' and a==0, (s['tarjetas'],a)); await ov.screenshot(path=D+'/camara.png')
        # cámaras: con el equipo completo, las 11 tarjetas enteras (bajo la cabecera y dentro de la pantalla) en todas las vistas
        vistas=await cp.evaluate("[...document.querySelectorAll('[data-l3=v] option')].map(o=>o.value)"); mal=[]; nv=0
        ok('Nueve cámaras para elegir', len(vistas)==9, vistas)
        for eq in (1,2):
            for esq in ('4-4-2','4-3-3'):
                for v in vistas:
                    for i in (('','1') if 'ateral' in v else ('',)):
                        await cp.evaluate("([eq,esq,v,i])=>{S.lu3d=Object.assign({},S.lu3d,{f:'camara',t:'escudo',v,i,m:''}); S.lite=true; S.team1.formation=S.team2.formation=esq; S.team2.xi=structuredClone(S.team1.xi); S.show=Object.assign({},S.show,{lineup:eq,luAt:Date.now()-20000,luPos:0,luHasta:0}); commit()}",[eq,esq,v,i])
                        s=await hasta(ov, lambda s: s['n']==eq and s['vista']==v and sum(s['tarjetas'])==11 and len(s['zonas'])==11 and s['t']>13, 9000); await ov.wait_for_timeout(250); s=await ov.evaluate(ST); nv+=1
                        z=s['zonas']; arr=min(y-h for x,y,h in z); aba=max(y for x,y,h in z); lado=min(min(x-h*.4,1920-x-h*.4) for x,y,h in z)
                        if len(z)!=11 or arr<150 or aba>1082 or lado<0: mal.append((eq,esq,v,i,round(arr),round(aba),round(lado)))
                        if esq=='4-3-3' and 'ateral' in v:   # el arquero va del lado de su equipo
                            izq=z[0][0]<960
                            if izq!=((eq==1)!=(i=='1')): mal.append((eq,v,i,'lado'))
        ok(f'Las 11 tarjetas enteras en las {nv} combinaciones, y cada equipo de su lado', not mal, mal)
        await cp.evaluate("S.lu3d=Object.assign({},S.lu3d,{v:'vuelta',i:'',m:'1'}); S.lite=false; S.show=Object.assign({},S.show,{lineup:1}); commit()"); await ov.wait_for_timeout(2500); xs=[]; arr=[]; aba=[]
        for _ in range(16):
            await ov.wait_for_timeout(700); z=(await ov.evaluate(ST))['zonas']; xs.append(z[-1][0]); arr.append(min(y-h for x,y,h in z)); aba.append(max(y for x,y,h in z))
        ok('Final en movimiento: la cámara se mece y nada se corta', max(xs)-min(xs)>40 and max(aba)<1082 and min(arr)>150, (round(max(xs)-min(xs)),round(min(arr)),round(max(aba))))
        await cp.select_option('[data-l3="v"]','lateral'); s=await hasta(ov, lambda s: s['vista']=='lateral', 6000); ok('Cambiar la cámara desde el panel, al aire', s['vista']=='lateral')
        await cp.evaluate("S.lu3d=Object.assign({},S.lu3d,{v:'clasica',m:''}); commit()")
        # vuelta a Cancha: sigue la de siempre
        await cp.click('#tLu1', click_count=2); await hasta(ov, lambda s: not s['corre'], 15000); await clic('[data-lumode="pitch"]'); await cp.wait_for_timeout(300); await cp.click('#tLu1', click_count=2); await ov.wait_for_timeout(1500)
        ok('Vista Cancha: igual que siempre, sin mando 3D', await ov.is_visible('#lineup') and await ov.locator('#luPks .pk').count()==11 and await cp.locator('[data-m3d]').count()==0)
        # fotos: a quién siguen
        await clic('[data-lumode="3d"]'); await cp.wait_for_timeout(300); tiene=lambda x: cp.evaluate("x=>!!L[claveFoto(L,'Tranque Vergara',x)]", x)
        async def fila(i,v): await cp.evaluate("([i,v])=>{const e=document.querySelectorAll('#plst1 .pr')[i].querySelector('.nm'); e.value=v; e.dispatchEvent(new Event('change',{bubbles:true}))}",[i,v]); await cp.wait_for_timeout(500)
        ok('Los tildes no importan', await tiene('Matias Rojas') and await tiene('MATÍAS ROJAS (C)'))
        await fila(7,'MATÍAS ROHAS'); ok('Nombre corregido en el plantel: mismo UID y misma foto; con el nombre antiguo (formación guardada) también aparece', await tiene('MATÍAS ROHAS') and await tiene('MATÍAS ROJAS') and await cp.evaluate("uidJugador(L,'Tranque Vergara','Matías Rohas')")=='TRANQUE VERGARA|MATIAS ROJAS')
        async def once(sel,v):
            e=cp.locator(sel); await e.focus(); await e.fill(v); await e.press('Tab'); await cp.wait_for_timeout(600)
        i=await cp.evaluate("[...document.querySelectorAll('#xi1 .nm')].findIndex(e=>e.value.startsWith('JOAQUÍN'))"); cel=f'#xi1 .xr:nth-of-type(n) .nm >> nth={i}'
        await once(cel,'Joaquín Pérez Lagos'); ok('Corregido en el once: la foto lo sigue y el plantel queda igual', await tiene('JOAQUÍN PÉREZ LAGOS') and await cp.evaluate("S.team1.roster.includes('JOAQUÍN PÉREZ LAGOS')"))
        await once(cel,'Bastián Reyes'); ok('Otro jugador en ese puesto: NO se lleva la foto ajena', not await tiene('BASTIÁN REYES') and await tiene('JOAQUÍN PÉREZ LAGOS'))
        ok('Un jugador escrito a mano también puede llevar foto', await cp.locator('[data-fj3="1"] .f3',has_text='REYES').count()==1)
        await cp.evaluate("S.team1.roster=S.team1.roster.replace('JOAQUÍN PÉREZ LAGOS','EMILIO TAPIA').replace('MATÍAS ROHAS','LUIS VERA'); for(const k of ['mid','fwd']) for(const p of S.team1.xi[k]) if(/ROHAS|ROJAS \\(C|JOAQU/.test(p.name)) p.name=''; commit()"); await cp.wait_for_timeout(500)
        ok('Fotos sin jugador: se avisan (y dos con el mismo nombre no rompen el panel)', 'sin jugador: 2' in await cp.locator('[data-f3s="1"]').inner_text(), await cp.locator('[data-f3s="1"] b').inner_text())
        await cp.locator('[data-f3s="1"]').locator('xpath=..').screenshot(path=D+'/panel_fotos.png')
        await cp.locator('[data-f3s="1"] div',has_text='JOAQUIN').locator('select').select_option('EMILIO TAPIA'); await cp.wait_for_timeout(500)
        ok('Reasignar: la foto pasa al jugador elegido', await tiene('EMILIO TAPIA') and not await tiene('JOAQUÍN PÉREZ LAGOS') and not await tiene('JOAQUÍN PÉREZ'))
        casos=await cp.evaluate("Object.keys(L).filter(k=>k.startsWith('jug:')).length"); await cp.click('#resetAll'); await cp.wait_for_timeout(300); await cp.click('#resetAll'); await cp.wait_for_timeout(700)
        ok('Restablecer todo conserva las fotos', casos>0 and await cp.evaluate("Object.keys(L).filter(k=>k.startsWith('jug:')).length")==casos and await cp.evaluate("S.lineupMode")=='list', casos)
        ok('OBS recibe lo mismo', await ov.evaluate("Object.keys(L).filter(k=>k.startsWith('jug:')).length")==casos)
        ok('Sin errores de JavaScript', not ERRS, ERRS[:3])
        await b.close()
    print(f'\n{sum(RES)}/{len(RES)} pruebas OK')
asyncio.run(main())
