# Fotos de los jugadores en la nube (Firebase simulado de test_nube.py): se guardan, se comprueban y vuelven en otro equipo.
import os, base64, io, random
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'test_nube.py')).read().split('\nasync def main')[0])
from PIL import Image
def foto(i, alfa=False, lado=900):   # con textura, para que pese como una foto real
    random.seed(i); im=Image.effect_noise((lado//6,lado//6),60).resize((lado,lado)).convert('RGB'); im=Image.blend(im,Image.new('RGB',(lado,lado),(i*37%255,i*71%255,90)),.5)
    if alfa: m=Image.new('L',(lado,lado),0); m.paste(255,(lado//4,lado//8,lado*3//4,lado)); im.putalpha(m)
    f=io.BytesIO(); im.save(f,'PNG' if alfa else 'JPEG'); return f.getvalue()
arch=lambda n,i,alfa=False:{'name':f'{n}.'+('png' if alfa else 'jpg'),'mimeType':'image/'+('png' if alfa else 'jpeg'),'buffer':foto(i,alfa)}
PL='\n'.join(f'{i} JUGADOR {a}' for i,a in enumerate('ALFA BRAVO CARLO DELTA ECO FARO GOLFO HOTEL INDIA JULIO KILO'.split(),1))
CORTE=[False]; _fb=firebase
async def firebase(route):
    if CORTE[0] and 'firestore' in route.request.url: return await route.abort()
    return await _fb(route)
FOTOS="Object.fromEntries(Object.entries(L).filter(([k])=>k.startsWith('jug:')))"
st=f'usuarios/{ADMIN}/temas/'; nube=lambda: {k:v for k,v in ((tema(st+'logos') or {}).get('logos') or {}).items() if k.startswith('jug:')}
toast=lambda p: p.evaluate("[...document.querySelectorAll('.toast,#toast,[role=status]')].map(x=>x.textContent).join('|')")
async def abrir(b, init=''):
    p=await nuevo(b)
    if init: await p.context.add_init_script(init)
    await p.goto(U+'/control.html?nube'); await p.wait_for_timeout(1500); await entrar(p,'admin@pva.cl','clave-admin'); await p.wait_for_timeout(4000)
    await p.evaluate("document.querySelector('[data-lumode=\"3d\"]').click()"); return p
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path='/usr/bin/google-chrome'); a=await abrir(b)
        await a.fill('#ro1',PL); await a.locator('#ro1').dispatch_event('change'); await a.wait_for_timeout(500)
        await a.set_input_files('[data-f3v="1"]',[arch(i,i,i%2==0) for i in range(1,12)])
        ok('Aviso: 11 fotos guardadas y comprobadas en la nube', await esperar_async(lambda: _t(a,'Fotos asignadas: 11 · Guardada y comprobada en la nube'),15), await toast(a))
        L1=await a.evaluate(FOTOS); ok('La nube tiene las 11, idénticas', len([k for k in L1 if not k.endswith('#')])==11 and nube()==L1, len(nube()))
        # otro equipo, con el servidor en vivo vacío
        retained.clear(); c=await abrir(b)
        ok('Otro equipo: las 11 vuelven idénticas desde la nube', await c.evaluate(FOTOS)==L1); ok('…y se ven en el panel', await c.locator('[data-fj3="1"] button.cara').count()==11)
        ok('…y quedan en el servidor en vivo para OBS', await esperar(lambda: any('/logos' in k and 'logoseq' not in k for k in retained),8))
        # sin nube: avisa, reintenta solo y no se pierde
        CORTE[0]=True; await c.click('[data-fj3="1"] button.cara >> nth=0'); await c.click('[data-fj3="1"] .aj button.warn'); await c.set_input_files('[data-f3="1-1"]',arch('x',50))
        ok('Firebase caído: avisa que no se guardó', await esperar_async(lambda: _t(c,'No se pudo guardar en la nube'),10), await toast(c))
        CORTE[0]=False; L2=await c.evaluate(FOTOS); ok('…y al volver se guarda solo', L2!=L1 and await esperar(lambda: nube()==L2,25))
        # cerrar la pestaña apenas subida la foto (sin alcanzar a llegar a la nube)
        CORTE[0]=True; await c.click('[data-fj3="1"] button.cara >> nth=1'); await c.click('[data-fj3="1"] .aj button.warn'); await c.set_input_files('[data-f3="1-2"]',arch('y',51)); await esperar_async(lambda: c.evaluate("!!document.querySelectorAll('[data-fj3=\"1\"] button.cara')[10]"),5)
        L3=await c.evaluate(FOTOS); C=c.context; await c.close(); retained.clear(); CORTE[0]=False
        ok('Cerró antes de guardar: la nube sigue con la anterior', nube()==L2 and L3!=L2)
        c=await C.new_page(); await c.goto(U+'/control.html?nube'); await c.wait_for_timeout(4000)
        ok('Al reabrir, la foto sigue y sube sola a la nube', await c.evaluate(FOTOS)==L3 and await esperar(lambda: nube()==L3,20), [len(nube()), await c.evaluate(FOTOS)==L3])
        # Safari: no crea WebP
        s=await abrir(b,"const o=HTMLCanvasElement.prototype.toDataURL;HTMLCanvasElement.prototype.toDataURL=function(t,q){return o.call(this,t==='image/webp'?'image/png':t,q)}")
        await s.fill('#ro2',PL); await s.locator('#ro2').dispatch_event('change'); await s.wait_for_timeout(500)
        await s.set_input_files('[data-f3v="2"]',[arch(i,60+i,i%2==0) for i in range(1,12)])
        ok('Safari: guarda y comprueba las 11', await esperar_async(lambda: _t(s,'Fotos asignadas: 11 · Guardada y comprobada en la nube'),20), await toast(s))
        w=await s.evaluate("Object.entries(L).filter(([k])=>k.startsWith('jug:')&&!k.endsWith('#')&&!k.includes('ANFA')).map(([k,v])=>[v.length,v.slice(5,15)])"); print('     pesos',w)
        ok('Safari: ninguna foto pasa de 80 mil caracteres', len(w)>=11 and max(x[0] for x in w)<=80000, w)
        # tope: 80 fotos al peso máximo caben en un guardado de Firestore (10 MB) y en un mensaje (8 MB)
        await s.evaluate("for(let i=0;Object.keys(L).filter(k=>k.startsWith('jug:')&&!k.endsWith('#')).length<80;i++)L['jug:TOPE|J'+i]='data:image/png;base64,'+'A'.repeat(79900); commitLogos()")
        L4=await s.evaluate(FOTOS); n=len(J.dumps(L4)); ok('80 fotos (tope) se guardan completas', await esperar(lambda: nube()==L4,25) and n<8*1024*1024, n)
        z=await abrir(b); ok('…y vuelven completas en otro equipo', await z.evaluate(FOTOS)==L4)
        ok('Sin accesos denegados', not DENEGADOS, DENEGADOS[:3]); ok('Sin errores', not ERRS, ERRS[:3]); await b.close()
    print(f'TOTAL {sum(RES)}/{len(RES)}')
async def _t(p,t): return t in await p.evaluate("document.body.textContent")
asyncio.run(main())
