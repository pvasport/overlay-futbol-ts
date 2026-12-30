# Estadio 3D en todas las pantallas a la vez (OBS y AL AIRE): mismo segundo y mismos colores; la VISTA PREVIA solo
# muestra lo preparado y no lo repite al salir al aire; la memoria de
# video no crece, y si el equipo quita el 3D se rearma solo.
import asyncio, os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'test2.py')).read().split('\nasync def main')[0])
from playwright.async_api import async_playwright
U=os.environ.get('TU','http://localhost:8766'); RES=[]; ERRS=[]
def ok(n,c,x=''): RES.append(bool(c)); print(('OK   ' if c else 'FALLA')+' '+n+(('  -> '+str(x)) if x or not c else ''),flush=True)
# cuenta lo que se pide y se suelta de memoria de video (la del contexto en uso)
ESPIA="""(()=>{const g=HTMLCanvasElement.prototype.getContext;window.__n={};HTMLCanvasElement.prototype.getContext=function(t,o){const c=g.call(this,t,o);
 if(c&&String(t).startsWith('webgl')&&!c.__e){c.__e=1;window.__gl=c;const n=window.__n={};for(const q of['Buffer','Texture','Renderbuffer','Framebuffer']){n[q]=0;const a=c['create'+q].bind(c),d=c['delete'+q].bind(c);c['create'+q]=()=>{n[q]++;return a()};c['delete'+q]=x=>{if(x)n[q]--;d(x)}}}return c}})()"""
ST="(()=>{if(!window.A3D)return null;const s=A3D.estado();return {t:s.t,n:s.n,corre:s.corre,pal:s.pal&&[s.pal.base,s.pal.medio,s.pal.acento].join(),w:Date.now()}})()"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        A=await b.new_context(viewport={'width':1500,'height':1200}); await setup(A); B=await b.new_context(viewport={'width':1920,'height':1080}); await setup(B)
        for c in (A,B): await c.add_init_script(ESPIA)
        cp=await A.new_page(); cp.on('pageerror',lambda e:ERRS.append('CP '+str(e)[:200])); cargas=[]; await cp.goto(U+'/control.html?sala=pant3d'); await cp.wait_for_timeout(2500)
        await cp.evaluate("""()=>{ for(const e of [S.team1,S.team2]){ ensureXI(e); let i=0; for(const k of ['gk','def','mid','fwd']) for(const j of e.xi[k]) j.name='JUGADOR '+(j.num=String(++i)); }
          elegirEquipo(S.team1,EQUIPOS_INCLUIDOS.find(x=>x.n==='Tranque Vergara')); elegirEquipo(S.team2,EQUIPOS_INCLUIDOS.find(x=>x.n==='Juventud Cantera')); S.lineupMode='3d'; commit(); }""")
        obs=await B.new_page(); obs.on('pageerror',lambda e:ERRS.append('OBS '+str(e)[:200])); await obs.goto(U+'/overlay.html?sala=pant3d&nosw'); await obs.wait_for_timeout(9000)
        cp.on('framenavigated',lambda f:cargas.append(f.url[-40:])); obs.on('framenavigated',lambda f:cargas.append(f.url[-40:]))
        F=lambda s:next(f for f in cp.frames if s in f.url); V={'obs':obs,'aire':F('preview&sala')}; PV=F('pvw')
        color=lambda n,js: cp.evaluate("([n,js])=>{L['c3d:'+claveEquipo(S['team'+n].name)]=js; commitLogos()}",[n,js])
        # inicio de la alineación en la hora común de cada pantalla: hora - segundo (en ms); detenida no cuenta
        async def partida():
            r={k:await v.evaluate("(()=>{if(!window.A3D)return [0,-1,""];const s=A3D.estado(),a=Date.now();return [a-s.t*1000,s.t,s.pal&&[s.pal.base,s.pal.medio,s.pal.acento].join()]})()") for k,v in V.items()}; return r
        async def comun(c):   # espera a que el color esté en las 2 (sin tarjeta gráfica, OBS dibuja menos de dos cuadros por segundo)
            for _ in range(100):
                if all(c in x[2] for x in (await partida()).values()): return
                await cp.wait_for_timeout(200)
        dif=lambda r: max(x[0] for x in r.values())-min(x[0] for x in r.values())
        async def comparar(tit, seg=20):
            for _ in range(60):
                r=await partida()
                if all(x[1]>1 for x in r.values()): break
                await cp.wait_for_timeout(250)
            for _ in range(seg*5):   # (este computador dibuja sin tarjeta gráfica: se espera a que OBS avise su partida)
                if dif(r)<150 and len({x[2] for x in r.values()})==1: break
                await cp.wait_for_timeout(200); r=await partida()
            d=dif(r); ok(tit+': OBS y AL AIRE en el mismo segundo', d<150, round(d)); ok(tit+': los mismos colores', len({x[2] for x in r.values()})==1, {k:x[2] for k,x in r.items()})
        await cp.click('#tLu1'); await cp.wait_for_timeout(3500); await cp.click('#tLu1'); await color(1,'{"cam":{"c":"#AA2200"}}'); await comparar('Al aire (y cambio de color mientras se arma)')
        for _ in range(100):
            s=await PV.evaluate(ST)
            if not s['corre']: break
            await cp.wait_for_timeout(200)
        ok('Al salir al aire se va de la VISTA PREVIA, sin repetirse', s['n']==0 and not s['corre'] and await PV.evaluate("S.show.lineup===0&&S.show.bug===LIVE_S.show.bug"), s)
        s=await obs.evaluate(ST); ok('…y OBS parte desde el comienzo', s['t']<9, s['t'])
        await cp.evaluate("document.querySelector('[data-m3=pausar]')?.click()"); await cp.wait_for_timeout(4500); t=[(await v.evaluate(ST))['t'] for v in V.values()]; ok('Pausar: las 2 se detienen en la misma línea', len(set(t))==1, t)
        n=(await obs.evaluate(ST))['n']; await cp.evaluate("document.querySelector('[data-m3=seguir]')?.click()"); await cp.wait_for_timeout(1200); await comparar('Seguir'); ok('…sin volver a armar nada', (await obs.evaluate(ST))['n']==n)
        # ida y vuelta rápida de color: queda el último, no el que se estaba armando
        await color(1,'{"cam":{"c":"#22AA44"}}'); await cp.wait_for_timeout(60); await color(1,'{"cam":{"c":"#AA2266"}}'); await cp.wait_for_timeout(1500); await comun('#AA2266'); r=await partida(); ok('Ida y vuelta rápida de color: queda el último en las 2', all('#AA2266' in x[2] for x in r.values()), {k:x[2] for k,x in r.items()})
        await color(1,'{"det":"#00FF88"}'); await comun('#00FF88'); await comparar('Cambio de color al aire'); r=await partida(); ok('Solo el color de Detalles también se ve en el estadio', all(x[2].endswith('#00FF88') for x in r.values()), {k:x[2] for k,x in r.items()})
        # memoria de video: seis cambios de color no dejan nada retenido
        n0=await obs.evaluate("Object.assign({},__n)")
        for i in range(6): await color(1,'{"cam":{"c":"#%02X4488"}}'%(20+i*30)); await obs.wait_for_timeout(1800)
        n1=await obs.evaluate("Object.assign({},__n)"); ok('Cambiar colores no acumula memoria de video', all(n1[k]<=n0[k]+2 for k in n0), (n0,n1))
        # el equipo quita el 3D
        g=await obs.evaluate_handle('__gl'); await g.evaluate("g=>g.getExtension('WEBGL_lose_context').loseContext()"); await obs.wait_for_timeout(3000)
        ok('Si el equipo quita el 3D, el estadio se rearma solo', await obs.evaluate("g=>g!==__gl&&!__gl.isContextLost()",g))
        await cp.click('#tLu1'); await cp.wait_for_timeout(10000)
        ok('Al terminar, las vistas del panel sueltan el 3D', all([await v.evaluate("__gl.isContextLost()") for v in (V['aire'],PV)])); ok('…y OBS lo deja listo para la próxima', not await obs.evaluate("__gl.isContextLost()"))
        await cp.click('#tLu2'); await cp.wait_for_timeout(2500); await cp.click('#tLu2'); await comparar('El otro equipo después')
        # segundo overlay (YoloBox, otra pestaña) con la hora corrida: AL AIRE quedaba en blanco esperando la hora del otro
        await cp.click('#tLu2'); await cp.wait_for_timeout(6000); await obs.goto('about:blank')
        for ms in (-45000, 12000):
            C=await b.new_context(viewport={'width':640,'height':360}); await C.add_init_script("(()=>{const D=Date,n=D.now.bind(D);Date=class extends D{constructor(...a){a.length?super(...a):super(n()+%d)}static now(){return n()+%d}}})()"%(ms,ms)); await setup(C)
            o=await C.new_page(); await o.goto(U+'/overlay.html?sala=pant3d&nosw'); V['reloj %+d s'%(ms//1000)]=o
        del V['obs']; await cp.wait_for_timeout(9000); await cp.click('#tLu1'); await cp.wait_for_timeout(1500); await cp.click('#tLu1'); r={k:[] for k in V}
        for _ in range(8):
            await cp.wait_for_timeout(1000)
            for k,v in V.items(): r[k].append((await v.evaluate(ST) or {}).get('t'))
        for k,x in r.items(): x=[t or 0 for t in x]; ok('Dos overlays con la hora distinta: la formación corre desde el comienzo en '+k, x[0]<6 and x[-1]>4 and all(q>=p for p,q in zip(x,x[1:])), x)
        cargas[:]=[c for c in cargas if 'blank' not in c]
        ok('Ninguna página se recargó', not cargas, cargas); ok('Sin errores de JavaScript', not ERRS, ERRS[:3]); await b.close()
    print(f'{sum(RES)}/{len(RES)}')
asyncio.run(main())
