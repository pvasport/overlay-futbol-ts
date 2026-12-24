"""Carga del panel sin pisar lo guardado: las tandas no vuelven a sus valores por omisión aunque lleguen antes que los
partidos (estado grande, en partes), un panel recién abierto no publica datos incompletos, el jugador 3D de la formación
sigue elegido al recargar, y los cambios se ordenan bien aunque el reloj de un equipo esté adelantado."""
import asyncio, os, json
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src=src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])','    except Exception as e: ERRS.append("DELIVER "+str(e)[:200])')
ERRS=[]; exec(src)
from playwright.async_api import async_playwright
U='http://localhost:8766'; RES=[]
def ok(n,c,x=''):
    c=bool(c); RES.append(c); print(('OK   ' if c else 'FALLA')+' '+n+(('  -> '+str(x)[:200]) if x and not c else ''), flush=True)
async def hasta(f, seg=6):
    for _ in range(int(seg*5)):
        if await f(): return True
        await asyncio.sleep(.2)
    return False
def ret(sala, t):
    v=[json.loads(v) for k,v in retained.items() if k.endswith('/'+sala+t)]
    return v[0] if v else None
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        A=await b.new_context(viewport={'width':1400,'height':2400}); await setup(A)
        cp=await A.new_page(); cp.on('pageerror',lambda e:ERRS.append('CP '+str(e)))
        await cp.goto(U+'/control.html?sala=carga1&nolock&debug'); await cp.wait_for_timeout(3000)
        E=cp.evaluate; W=cp.wait_for_timeout
        # ---- dos partidos; la tanda del segundo, editada ----
        await E("PVA_UI.estado.tab='pre'"); await W(400); await cp.click('#ptNuevo'); await W(1200)
        ids=await E("__S().partidos.map(p=>p.id)")
        await E(f"(()=>{{const t=__TS().tandas['{ids[1]}']; t.profiles.ent.blocks[1].on=false; t.profiles.ent.blocks[2].label='BLOQUE EDITADO'; tdPublish(true)}})()"); await W(800)
        # estado grande (va en partes y termina de llegar después de la tanda)
        await E("(()=>{const S=__S(); S.bib=Object.assign({},S.bib,{datos:Object.assign({},(S.bib||{}).datos,{relleno:'x'.repeat(300000)})}); __commit()})()"); await W(1500)
        r=ret('carga1','/tanda')
        ok('La tanda editada quedó guardada en el servidor', r and r['tanda']['tandas'][ids[1]]['profiles']['ent']['blocks'][1]['on'] is False, '')
        ok('El estado grande se envía en partes', any(k.endswith('/carga1/state/parte/0') for k in retained))
        for _ in range(2):
            await cp.reload(); await W(4500)
            t=await E(f"(()=>{{const t=__TS().tandas['{ids[1]}']; return t ? [t.profiles.ent.blocks[1].on, t.profiles.ent.blocks[2].label] : null}})()")
            ok('Tras recargar (la tanda llega antes que los partidos): la tanda del 2.º partido conserva sus cambios', t==[False,'BLOQUE EDITADO'], t)
            r=ret('carga1','/tanda')['tanda']['tandas'].get(ids[1])
            ok('…y no se reenvía la tanda por omisión al servidor', r and r['profiles']['ent']['blocks'][1]['on'] is False and r['profiles']['ent']['blocks'][2].get('label')=='BLOQUE EDITADO')
        # ---- panel nuevo (sin copia local) en un servidor con datos: no publica nada incompleto ----
        C=await b.new_context(viewport={'width':1400,'height':2400}); await setup(C)
        cp2=await C.new_page(); cp2.on('pageerror',lambda e:ERRS.append('CP2 '+str(e)))
        n0=json.dumps(ret('carga1','/tanda')); s0=ret('carga1','/state')
        await cp2.goto(U+'/control.html?sala=carga1&nolock&debug'); await cp2.wait_for_timeout(5000)
        ok('Otro equipo sin nada guardado: ve las tandas y los partidos de la sala', await cp2.evaluate(f"!!__TS().tandas['{ids[1]}'] && __TS().tandas['{ids[1]}'].profiles.ent.blocks[2].label==='BLOQUE EDITADO' && __S().partidos.length===2"))
        ok('…y no cambia la tanda guardada', json.dumps(ret('carga1','/tanda'))==n0)
        # ---- jugador 3D de la formación: sigue elegido al recargar y al cambiar de pestaña ----
        await E("PVA_UI.estado.tab='pre'"); await W(500)
        await cp.select_option('[data-ptliga="0"]', 'aso/forestal'); await W(400)
        await cp.select_option('[data-eqsel="1"]', 'eq/forestal/tranque-vergara'); await W(800)
        await cp.select_option('[data-j3d="1"]', 'domina'); await W(1500)
        await cp.reload(); await W(4500)
        ok('Jugador 3D: sigue elegido al recargar', await cp.input_value('[data-j3d="1"]')=='domina', await cp.input_value('[data-j3d="1"]'))
        await E("PVA_UI.estado.tab='live'"); await W(600); await E("PVA_UI.estado.tab='pre'"); await W(600)
        ok('…y al cambiar de pestaña', await cp.input_value('[data-j3d="1"]')=='domina')
        await cp2.reload(); await cp2.wait_for_timeout(4500); await cp2.evaluate("PVA_UI.estado.tab='pre'"); await cp2.wait_for_timeout(600)
        ok('…y en otro equipo con la misma sala', await cp2.input_value('[data-j3d="1"]')=='domina')
        # ---- jugador 3D en un navegador que no lee las texturas con createImageBitmap (como a veces el de OBS) ----
        await E("(()=>{const S=__S(); S.show.lineup=1; __commit()})()")
        for malo in (False, True):
            D=await b.new_context(viewport={'width':1920,'height':1080}); await setup(D)
            if malo: await D.add_init_script("window.createImageBitmap=()=>Promise.reject(new Error('sin createImageBitmap'))")
            ov=await D.new_page(); await ov.goto(U+'/overlay.html?sala=carga1')
            await ov.wait_for_function("window.P3D && P3D.state().shown===1", timeout=30000)
            st=await ov.evaluate("JSON.stringify({piel:P3D.state().piel, r:P3D.state().texRecuperadas})")
            if malo: ok('Jugador 3D: si el navegador no lee las texturas, se recuperan y la piel tiene color', json.loads(st)['piel'] and json.loads(st)['r']>0, st)
            else: ok('Jugador 3D: piel con su textura (sin recuperar nada en un navegador normal)', json.loads(st)=={'piel':True,'r':0}, st)
            await D.close()
        await E("(()=>{const S=__S(); S.show.lineup=0; __commit()})()"); await W(500)
        # ---- reloj adelantado: los cambios de otro equipo igual se aplican ----
        await cp2.evaluate("(()=>{const r=Date.now; Date.now=()=>r()+300000})()")   # 5 minutos adelantado
        await cp2.fill('[data-f="introTitle"]','ADELANTADO')
        ok('Equipo con el reloj adelantado: su cambio llega', await hasta(lambda: cp.evaluate("__S().introTitle==='ADELANTADO'")), await cp.evaluate("__S().introTitle"))
        await cp.fill('[data-f="introTitle"]','DESPUES')
        ok('…y un cambio posterior desde el equipo con la hora correcta también (no queda "más viejo")', await hasta(lambda: cp2.evaluate("__S().introTitle==='DESPUES'")) and await hasta(lambda: asyncio.sleep(0, ret('carga1','/state')['state']['introTitle']=='DESPUES')), await cp2.input_value('[data-f="introTitle"]'))
        await cp2.fill('[data-f="introTitle"]','OTRA VEZ')
        ok('…y vuelve a funcionar en el otro sentido', await hasta(lambda: cp.evaluate("__S().introTitle==='OTRA VEZ'")))
        ok('Sin errores en las páginas', not ERRS, ERRS[:3])
        await b.close()
    print(f'\nRESUMEN carga: ok={sum(RES)} falla={len(RES)-sum(RES)}')
asyncio.run(main())
