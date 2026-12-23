# Intercambiar local/visita con latencia de red (0,4 s, en orden por cliente) y clics durante la ventana de eco
import asyncio, json
from playwright.async_api import async_playwright
RAIZ_LOGOS = __import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)), '..', 'logos')
MOCK=open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'test2.py')).read().split('MOCK = r"""')[1].split('"""')[0]
def coincide(f, t):
    a, b = f.split('/'), t.split('/')
    for i, x in enumerate(a):
        if x == '#': return True
        if i >= len(b) or (x != '+' and x != b[i]): return False
    return len(a) == len(b)
retained={}; subs=[]; LAT=0.4; queues={}; RES=[]; ERRS=[]
# dos servidores con latencias distintas (el de respaldo es MÁS rápido, el caso más exigente para el orden)
LATS={'wss://broker.emqx.io:8084/mqtt':0.4,'wss://broker.hivemq.com:8884/mqtt':0.25}
def ok(n,c,x=''):
    RES.append(c); print(('OK   ' if c else 'FALLA')+' '+n+(('  -> '+str(x)) if x else ''))
async def deliver(frame,t,p,r,url=''):
    await asyncio.sleep(LATS.get(url,LAT))
    try: await frame.evaluate("([t,p,r,u])=>window.__mq_deliver(t,p,r,u)",[t,p,r,url or null])
    except Exception: pass
def Q(fr,url=''):
    k=(fr,url)
    if k not in queues:
        q=asyncio.Queue(); queues[k]=q
        async def wk():
            while True:
                a=await q.get(); await deliver(*a)
        asyncio.get_event_loop().create_task(wk())
    return queues[k]
async def setup(ctx):
    await ctx.add_init_script("try{localStorage.setItem('pva2_ui_v1',JSON.stringify({tab:'all',secs:{}}))}catch(e){}")
    await ctx.add_init_script("window.__mq_v2=true")
    await ctx.route('**/mqtt.min.js*', lambda route: route.fulfill(body=MOCK, content_type='application/javascript'))
    async def sub(source, topics, url=''):
        ts=json.loads(topics); subs.append((source['frame'],ts,url))
        for f in ts:
            for k, v in list(retained.items()):
                u2, t2 = k.split('|', 1)
                if u2 == url and coincide(f, t2): Q(source['frame'],url).put_nowait((source['frame'],t2,v,True,url))
    async def pub(source,t,p,r,url=''):
        if r:
            if p == '': retained.pop(url+'|'+t, None)
            else: retained[url+'|'+t]=p
        for fr,ts,u in list(subs):
            if u==url and any(coincide(f, t) for f in ts): Q(fr,url).put_nowait((fr,t,p,False,url))
    await ctx.expose_binding('__mq_sub',sub); await ctx.expose_binding('__mq_pub',pub)
U='http://localhost:8766'
LOGO={'ANFA QUILLOTA':'logos/quillota.png','LOS PLACERES':'logos/aflp.png'}
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        A=await b.new_context(viewport={'width':1300,'height':2800}); await setup(A)
        B=await b.new_context(viewport={'width':1920,'height':1080}); await setup(B)
        D=await b.new_context(viewport={'width':400,'height':800}); await setup(D)
        ov=await B.new_page(); ov.on('pageerror',lambda e:ERRS.append(str(e))); await ov.goto(U+'/overlay.html?sala=swap01&preview')
        cp=await A.new_page(); cp.on('pageerror',lambda e:ERRS.append(str(e))); await cp.goto(U+'/control.html?sala=swap01'); await cp.wait_for_timeout(3500)
        ph=await D.new_page(); ph.on('pageerror',lambda e:ERRS.append(str(e))); await ph.goto(U+'/control.html?sala=swap01'); await ph.wait_for_timeout(3500)
        await cp.fill('[data-f="team2.name"]','LOS PLACERES'); await cp.wait_for_timeout(2500)
        async def check(tag):
            await asyncio.sleep(3.5)
            good=True; det=[]
            for pg,nm in ((cp,'PC'),(ph,'cel')):
                for n in (1,2):
                    name=await pg.input_value(f'[data-f="team{n}.name"]'); lg=await pg.eval_on_selector(f'#eqL{n}','e=>e.getAttribute("src")')   # logo que hereda el equipo
                    good&= LOGO.get(name)==lg; det.append(f'{nm}{n}:{name[:6]}/{lg[6:10]}')
            src=await ov.eval_on_selector_all('#bug img','es=>es.map(e=>e.getAttribute("src"))')
            nm1=await cp.input_value('[data-f="team1.name"]'); good&= src[1]==LOGO.get(nm1)
            ok('Nombre y logo coinciden: '+tag, good, ' '.join(det))
        # 1) escribir y cambiar de inmediato
        await cp.fill('[data-f="team1.abbr"]','QLL'); await cp.wait_for_timeout(300); await cp.click('#swap'); await check('editar y luego intercambiar')
        # 2) intercambiar dos veces durante la ventana del eco
        await cp.fill('[data-f="team1.abbr"]','XX'); await cp.wait_for_timeout(300); await cp.click('#swap'); await cp.wait_for_timeout(450); await cp.click('#swap'); await check('intercambiar dos veces rápido')
        # 3) doble clic
        await cp.dblclick('#swap'); await check('doble clic')
        # 4) intercambiar desde el celular mientras el PC edita
        await cp.fill('[data-f="team2.abbr"]','YY'); await ph.click('#swap'); await cp.wait_for_timeout(500); await cp.click('#swap'); await check('PC y celular a la vez')
        # 5) corregir un logo después de intercambiar
        await cp.click('#swap'); await cp.wait_for_timeout(450); await cp.select_option('[data-eqsel="1"]','eq/forestal/olimpico'); await asyncio.sleep(3.5)
        ok('Elegir un club después de intercambiar: nombre fijo y su logo', await cp.eval_on_selector('[data-eqsel="1"]','e=>e.value')=='eq/forestal/olimpico' and await cp.inner_text('[data-eqnom="1"]')=='Olímpico' and await cp.locator('[data-f="team1.name"]').count()==0 and (await ov.eval_on_selector_all('#bug img','es=>es.map(e=>e.getAttribute("src"))'))[1]=='logos/equipos/forestal/olimpico.webp')
        # todas las piezas del overlay tras intercambiar (con un logo subido)
        await cp.set_input_files('#bibLogoUp', RAIZ_LOGOS + '/arfa.png'); await asyncio.sleep(1.5)   # (logo propio: se sube en Biblioteca; vista con todas las pestañas)
        await cp.select_option('[data-eqsel="2"]', await cp.eval_on_selector('[data-eqsel="2"]', "e=>[...e.options].map(o=>o.value).filter(v=>v.startsWith('eq')&&!v.startsWith('eq/')).pop()")); await asyncio.sleep(2)
        up=await cp.eval_on_selector('#l2','e=>e.getAttribute("src")')
        await cp.click('#swap'); await asyncio.sleep(2.5)
        ok('Logo subido viaja con su equipo (panel)', await cp.eval_on_selector('#l1','e=>e.getAttribute("src")')==up and (await cp.eval_on_selector('[data-eqsel="1"]','e=>e.value')).startswith('eq'))
        for btn,sel in [('#tIntro','#intro .t1 img'),('#tResult','#result .t1 img'),('#tPens','#pens img[data-l="team1"]'),('#tLu1','#luLogo'),('#tHg1','#hgLogo')]:
            await cp.click(btn, click_count=2); await asyncio.sleep(2.5)
            src=await ov.eval_on_selector(sel,'e=>e.getAttribute("src")')
            ok('Overlay tras intercambiar: '+btn, src==up, (src or '')[:30])
            await cp.click(btn, click_count=2); await asyncio.sleep(1.5)
        await cp.click('[data-goal="1"]'); await asyncio.sleep(1.5)
        ok('Animación de gol con el logo correcto', await ov.eval_on_selector('#goalLogo','e=>e.getAttribute("src")')==up)
        ok('Sin errores de JavaScript', not ERRS, ERRS[:2])
        await b.close()
    print(f'\n{sum(RES)}/{len(RES)} pruebas OK')
asyncio.run(main())
