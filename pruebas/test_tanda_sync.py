"""Tanda con dos equipos de la misma sala (computador y teléfono): el teléfono que estuvo desconectado con algo pendiente
no devuelve su tanda vieja al reconectarse ni al recargar (los bloques borrados no reaparecen, los campos no vuelven
atrás). Un mensaje atrasado tampoco pisa lo más nuevo."""
import asyncio, os, json
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'test2.py')).read().split('async def main')[0]
src=src.replace('    except Exception as e: print("DELIVER ERR", str(e)[:300])','    except Exception as e: ERRS.append("DELIVER "+str(e)[:200])')
ERRS=[]; exec(src)
from playwright.async_api import async_playwright
U='http://localhost:8766'; RES=[]
def ok(n,c,x=''):
    c=bool(c); RES.append(c); print(('OK   ' if c else 'FALLA')+' '+n+(('  -> '+str(x)[:200]) if x and not c else ''), flush=True)
def ret(sala, t):
    v=[json.loads(v) for k,v in retained.items() if k.endswith('/'+sala+t)]
    return v[0] if v else None
async def hasta(f, seg=6):
    for _ in range(int(seg*5)):
        try:
            if await f(): return True
        except Exception: pass
        await asyncio.sleep(.2)
    return False
FOTO="(()=>{const t=__TS().tandas[__S().partidos[0].id].profiles.ent; return JSON.stringify([t.blocks.length, t.blocks.map(b=>b.label||'').join('|')])})()"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        async def panel(w):
            C=await b.new_context(viewport={'width':w,'height':2000}); await setup(C)
            pg=await C.new_page(); pg.on('pageerror',lambda e:ERRS.append(str(e)))
            await pg.goto(U+'/control.html?sala=tsync1&nolock&debug'); await pg.wait_for_timeout(3500); return pg
        pc=await panel(1400); tel=await panel(420)
        def bloques(pg): return pg.evaluate("__TS().tandas[__S().partidos[0].id].profiles.ent.blocks.length")
        n0=await bloques(pc)
        for vuelta, recarga in ((1, False), (2, True)):
            # el teléfono queda sin conexión con un cambio propio pendiente (su tanda de antes)
            await tel.evaluate("__mq_setOff(true)")
            await tel.evaluate("(()=>{const t=__TS().tandas[__S().partidos[0].id].profiles.ent; t.blocks[0].label='DEL TELEFONO'; tdPublish(true)})()"); await tel.wait_for_timeout(600)
            # en el computador: se borran dos bloques y se cambia un campo
            await pc.evaluate(f"(()=>{{const t=__TS().tandas[__S().partidos[0].id].profiles.ent; t.blocks.splice(2,2); t.blocks[1].label='CAMBIO PC {vuelta}'; tdPublish(true)}})()"); await pc.wait_for_timeout(1200)
            esperado=await pc.evaluate(FOTO)
            if recarga: await tel.evaluate("localStorage.removeItem('__mq_start_off')"); await tel.reload(); await tel.wait_for_timeout(500)
            await tel.evaluate("__mq_setOff(false)")
            como='al recargar' if recarga else 'al reconectarse'
            ok(f'Teléfono {como}: recibe la tanda del computador (bloques borrados y campo cambiado)', await hasta(lambda: tel.evaluate(FOTO).__eq__(esperado) if False else tel.evaluate(f"{FOTO}==={json.dumps(esperado)}"), 8), await tel.evaluate(FOTO))
            await pc.wait_for_timeout(3000)
            ok(f'…y no devuelve su tanda vieja: el computador sigue igual ({como})', await pc.evaluate(FOTO)==esperado, await pc.evaluate(FOTO))
            r=ret('tsync1','/tanda'); rt=r['tanda']['tandas'][list(r['tanda']['tandas'].keys())[0]]['profiles']['ent']['blocks'] if r else []
            ok(f'…ni en el servidor ({como})', json.dumps([len(rt), '|'.join(x.get('label','') for x in rt)], separators=(',',':'))==esperado, [len(rt)])
            ok(f'…y el teléfono no queda con nada pendiente', await hasta(lambda: tel.evaluate("!SY.tanda || SY.tanda.ok"), 4))
        ok('Se borraron 4 bloques en total y no reaparecieron', await bloques(pc)==n0-4 and await bloques(tel)==n0-4)
        # un mensaje atrasado (marca vieja) no pisa lo más nuevo aunque llegue en vivo
        viejo=dict(ret('tsync1','/tanda')); viejo['m']=viejo.get('m',viejo['sentAt'])-600000; viejo['sentAt']-=600000; viejo['mid']='atrasado:1'; viejo['from']='otro'
        t=json.loads(json.dumps(viejo['tanda'])); pid=list(t['tandas'].keys())[0]; t['tandas'][pid]['profiles']['ent']['blocks'][1]['label']='ATRASADO'; viejo['tanda']=t
        k=[k for k in retained if k.endswith('/tsync1/tanda')][0]
        for pg in (pc, tel): await deliver(pg.main_frame, k, json.dumps(viejo), False)
        await pc.wait_for_timeout(800)
        ok('Un mensaje atrasado que llega en vivo no pisa la tanda más nueva', 'ATRASADO' not in await pc.evaluate(FOTO) and 'ATRASADO' not in await tel.evaluate(FOTO))
        # ---- Vista Previa: solo con el botón (interruptor) ----
        rev="(()=>{const r=PVA.revision&&PVA.revision(); return r?r.i:null})()"
        await pc.click('.tabs [data-tab="tanda"]'); await pc.wait_for_timeout(400)
        await pc.click('#tdk [data-tds="ctl"]'); await pc.wait_for_timeout(300)
        await pc.click('#tdList .bl:nth-child(3) .nm'); await pc.wait_for_timeout(600)
        ok('Tocar un bloque de la lista no enciende la Vista Previa', await pc.evaluate("TD_REV")==None)
        await pc.click('#tdk [data-tds="ed"]'); await pc.wait_for_timeout(300)
        ok('…solo lo elige para editar', await pc.input_value('#tdSel')=='2')
        ok('Botón "Vista Previa" apagado', 'Vista Previa' in await pc.inner_text('#tdView') and 'apagada' in await pc.inner_text('#tdView') and 'Revisar' not in await pc.inner_text('#tdView'))
        await pc.click('#tdView'); await pc.wait_for_timeout(600)
        ok('Al tocarlo se enciende con el bloque que se edita', await pc.evaluate("TD_REV && TD_REV.i")==2 and 'encendida' in await pc.inner_text('#tdView'))
        await pc.select_option('#tdSel','4'); await pc.wait_for_timeout(800)
        ok('Con la Vista Previa encendida, sigue al bloque elegido', await pc.evaluate("TD_REV && TD_REV.i")==4)
        campo=pc.locator('#tdFields input[type=text]').first; clave=await campo.get_attribute('data-tdp')
        await campo.fill('EDITADO CON VISTA PREVIA'); await pc.wait_for_timeout(3500)
        ok('Un cambio con la Vista Previa encendida no vuelve atrás', await pc.evaluate(f"TT.blocks[4]['{clave}']")=='EDITADO CON VISTA PREVIA' and await campo.input_value()=='EDITADO CON VISTA PREVIA')
        ok('…llega al otro equipo', await hasta(lambda: tel.evaluate(f"__TS().tandas[__S().partidos[0].id].profiles.ent.blocks[4]['{clave}']==='EDITADO CON VISTA PREVIA'"), 5))
        ok('…y la Vista Previa sigue encendida (nunca se apaga sola)', await pc.evaluate("TD_REV && TD_REV.i")==4)
        await pc.click('[data-tdprof="ini"]'); await pc.wait_for_timeout(700)
        ok('Al cambiar de perfil sigue encendida', await pc.evaluate("!!TD_REV"))
        await pc.click('[data-tdprof="ent"]'); await pc.wait_for_timeout(500); await pc.click('#tdk [data-tds="ed"]'); await pc.wait_for_timeout(300)
        await pc.click('#tdView'); await pc.wait_for_timeout(500)
        ok('Al tocarlo de nuevo se apaga', await pc.evaluate("TD_REV")==None and 'apagada' in await pc.inner_text('#tdView'))
        # ---- guardado visible (sin sesión: servidor) ----
        ok('Indicador de guardado', 'Guardado' in await pc.inner_text('#tdGuardado'), await pc.inner_text('#tdGuardado'))
        await pc.click('#tdGuardar'); await pc.wait_for_timeout(500)
        ok('Botón Guardar (sin sesión): envía al servidor y lo dice', 'servidor' in await pc.inner_text('#tdGuardado'), await pc.inner_text('#tdGuardado'))
        ok('Sin errores en las páginas', not ERRS, ERRS[:3])
        await b.close()
    print(f'\nRESUMEN tanda_sync: ok={sum(RES)} falla={len(RES)-sum(RES)}')
asyncio.run(main())
