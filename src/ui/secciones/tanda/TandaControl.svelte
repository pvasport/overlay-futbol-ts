<!-- Tanda → Control: encender/apagar, modo, avance, reparto del tiempo, lista de bloques y plantillas (se guardan en Recursos). -->
<script lang="ts">
  import { panel } from '../../panel/contexto.svelte';
  import { td, tandaFoto, estado, perfil, perfilAlAire, planAqui, planCualquiera, esActiva, nombre, resumen, encenderApagar, modo, paso, mostrar, moverBloque, eliminar, agregarBloque, mantenerTotal, publicar, repartir, cortina } from '../../panel/tanda.svelte';
  const S = $derived(estado());
  const Tt = $derived(tandaFoto());
  const t = $derived.by(() => { void td.tic; return panel()?.ahora() ?? Date.now(); });
  const activa = $derived.by(() => { void Tt; void S; return esActiva(); });   // solo la tanda del partido activo sale al aire
  const pa = $derived(planCualquiera(activa ? Tt : panel()?.TA ?? null, S, t)), p = $derived(planAqui(Tt, S, t));
  const enc = $derived(!!(S?.tanda?.on) && !pa.ended), aqui = $derived(enc && !!S && perfilAlAire(S) === perfil());
  const rev = $derived.by(() => { void td.tic; void Tt; return panel()?.revision() ?? null; });

  const pw = $derived(!S ? '⏻ TANDA APAGADA — encender' : aqui ? `⏻ ${TND_PNAME[perfil()].toUpperCase()} AL AIRE — apagar` : enc ? `⏻ AL AIRE: ${TND_PNAME[perfilAlAire(S)].toUpperCase()} — cambiar a ${TND_PNAME[perfil()].toUpperCase()}` : `⏻ TANDA APAGADA — encender ${TND_PNAME[perfil()].toUpperCase()}`);
  const tiempos = $derived.by(() => {
    if (!Tt || !S) return { a: '⏱ 0:00', b: '', w: 0 };
    const tt = TND_total(Tt, S), a = S.tanda!;
    if (aqui && a.mode === 'auto' && p.total) { const el = p.elapsed! / 1000, all = p.total / 1000; return { a: `▶ ${TND_fmt(el)} de ${TND_fmt(all)}`, b: `quedan ${TND_fmt(all - el)}`, w: Math.min(100, el / all * 100) }; }
    if (aqui) return { a: `✋ Al aire hace ${TND_fmt((t - (a.at || t)) / 1000)}`, b: `en automático duraría ${TND_fmt(tt.total)}`, w: 0 };
    return { a: `⏱ Duración total: ${TND_fmt(tt.total)}`, b: `${TND_PNAME[perfil()]} · ${tt.n} bloques incluidos · bloques ${TND_fmt(tt.blocks)}${tt.count ? ` + cuenta regresiva ${TND_fmt(tt.count)}` : ''}${tt.close ? ` + cortina de salida ${TND_fmt(tt.close)}` : ''}${Tt.g.keepTotal ? ' · total fijo' : ''}`, w: 0 };
  });

  // ---- lista: clic, flechas, candado, incluir, editar, eliminar ----
  let recienArrastre = false;
  function clicLista(ev: MouseEvent): void {
    const tg = ev.target as HTMLElement, row = tg.closest<HTMLElement>('.bl'), c = panel();
    if (!row || !c || !c.TT || tg.closest('.grip') || recienArrastre) return;
    const i = +row.dataset.i!, L = c.TT.blocks!;
    if (tg.matches('input')) { L[i].on = (tg as HTMLInputElement).checked; mantenerTotal(); publicar(); return; }
    if (tg.matches('.lk')) { L[i].lock = !L[i].lock; publicar(); return; }
    if (tg.matches('.up, .dn')) { const j = i + (tg.matches('.up') ? -1 : 1); if (j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; if (td.ed === i) td.ed = j; else if (td.ed === j) td.ed = i; td.ask = -1; publicar(); return; }
    if (tg.matches('.ed')) { td.ed = i; td.sub = 'ed'; return; }
    if (tg.matches('.del')) { td.ask = i; return; }
    if (tg.matches('.no')) { td.ask = -1; return; }
    if (tg.matches('.yes')) { eliminar(i); return; }
    if (td.ask === i) return;
    mostrar(i);
  }
  // ---- arrastrar para cambiar el orden (además de ↑ ↓); funciona con mouse y con el dedo ----
  let lista: HTMLElement;
  let arr: { i: number; to: number; row: HTMLElement; y0: number; rows: HTMLElement[]; mids: number[] } | null = null;
  function bajar(e: PointerEvent): void {
    const g = (e.target as HTMLElement).closest<HTMLElement>('.grip'); if (!g || !Tt) return;
    const row = g.closest<HTMLElement>('.bl')!, rows = [...lista.querySelectorAll<HTMLElement>('.bl')];
    arr = { i: +row.dataset.i!, to: +row.dataset.i!, row, y0: e.clientY, rows, mids: rows.map(r => { const b = r.getBoundingClientRect(); return b.top + b.height / 2; }) };
    try { g.setPointerCapture(e.pointerId); } catch { /* */ }
    row.classList.add('dragging'); e.preventDefault();
  }
  function mover(e: PointerEvent): void {
    const d = arr; if (!d) return;
    d.row.style.transform = `translateY(${e.clientY - d.y0}px)`;
    const otras = d.rows.filter((r, k) => k !== d.i), om = d.mids.filter((m, k) => k !== d.i);
    d.to = om.filter(m => m < e.clientY).length;
    otras.forEach((r, k) => { r.classList.toggle('dropb', k === d.to); r.classList.toggle('dropa', d.to === otras.length && k === otras.length - 1); });
  }
  function soltar(): void {
    const d = arr; if (!d) return; arr = null;
    d.rows.forEach(r => r.classList.remove('dropb', 'dropa', 'dragging')); d.row.style.transform = '';
    recienArrastre = true; setTimeout(() => (recienArrastre = false), 50);
    moverBloque(d.i, d.to);
  }

  // ---- plantillas ----
  function elegirPlantilla(ev: MouseEvent): void {
    const tg = ev.target as HTMLElement, c = panel(); if (!c || !c.TT) return;
    const b = tg.closest<HTMLElement>('[data-t]'); if (!b) return; const k = b.dataset.t!;
    let nb: BloqueTanda;
    if (k[0] === 'b') { const P = TND_TPL[+k.slice(1)]; nb = Object.assign(TND_block(P.type), JSON.parse(JSON.stringify(P.b))); }
    else if (k[0] === 'm') { nb = JSON.parse(JSON.stringify(c.TT.tpl[+k.slice(1)])); nb.id = TND_id(); nb.on = true; }
    else nb = TND_block(k.slice(1));
    agregarBloque(nb);
  }

  // ---- reparto del tiempo total: tiempo de los bloques + cuenta regresiva de la cortina de salida ----
  let tTotal = $state(0), tCortina = $state(10), mantener = $state(false), textoTotal = $state(''), textoCortina = $state('');
  function abrirReparto(): void {
    if (td.reparto) { td.reparto = false; return; }
    const c = panel(); if (!c || !c.TT) return;
    const cb = cortina(c.TT);
    tTotal = c.TT.profiles[perfil()].blocksTotal || TND_total(c.TT, c.S).blocks; tCortina = cb ? TND_secs(cb) : 0;
    textoTotal = TND_fmt(tTotal); textoCortina = tCortina ? String(tCortina) : ''; mantener = !!c.TT.g.keepTotal;
    td.reparto = true; errorReparto = '';
  }
  let errorReparto = $state('');
  const vista = $derived.by(() => {
    if (!Tt || !td.reparto) return { ok: false, txt: '', hayCortina: false };
    const cb = cortina(Tt), r = TND_distribute(Tt, tTotal, panel()?.S);
    if (errorReparto) return { ok: false, txt: errorReparto, hayCortina: !!cb };
    if (!r.ok) return { ok: false, txt: '⚠ ' + r.msg, hayCortina: !!cb };
    return { ok: true, txt: `Total de la tanda: ${TND_fmt(tTotal + (cb ? tCortina : 0))}  (bloques ${TND_fmt(tTotal)}${cb ? ` + cortina de salida ${TND_fmt(tCortina)}` : ''})`, hayCortina: !!cb };
  });
  function aplicarReparto(): void {
    const c = panel(); if (!c || !c.TT) return;
    const cb = cortina(c.TT); if (cb && !(tCortina >= 1)) { errorReparto = '⚠ Indica los segundos de la cortina de salida.'; return; }
    c.TT.g.keepTotal = mantener;
    if (repartir(tTotal, cb ? tCortina : 0)) td.reparto = false;
  }
  const TOTALES = [[60, '1:00'], [90, '1:30'], [120, '2:00'], [180, '3:00'], [300, '5:00']] as const;
</script>

{#if activa}<button id="tdPw" class:on={enc} onclick={() => encenderApagar()}>{pw}</button>{:else}<button id="tdPw" disabled title="Activa su partido en Pre-Live para sacarla al aire">⏻ Solo la tanda del partido activo sale al aire</button>{/if}
<div class="tdgrp">
  <div class="tdl">Modo</div>
  <div class="tdseg">{#each [['manual', '✋ Manual'], ['auto', '▶ Automático']] as const as [k, txt] (k)}<button data-tdmode={k} class:on={(S?.tanda?.mode || 'manual') === k} onclick={() => modo(k)}>{txt}</button>{/each}</div>
</div>
<div class="tdgrp">
  <div class="tdl">Avance</div>
  <div id="tdTime"><div class="tdtl"><b id="tdTotal">{tiempos.a}</b><span id="tdTotTxt">{tiempos.b}</span></div>
    <div class="tdpl"><span>Toda la tanda</span><div id="tdProgAll" title="Avance de toda la tanda"><i style:width={tiempos.w + '%'}></i></div></div>
    <div class="tdpl"><span>Bloque actual</span><div id="tdProg" title="Avance del bloque actual"><i style:width={aqui && S?.tanda?.mode === 'auto' && p.prog != null ? Math.min(100, p.prog * 100) + '%' : '0'}></i></div></div>
  </div>
  <div class="tdnav"><button id="tdPrev" onclick={() => paso(-1)}>◀ Anterior</button><button id="tdNext" onclick={() => paso(1)}>Siguiente ▶</button></div>
</div>
<div class="tdgrp">
  <div class="tdl">Tiempo</div>
  <button id="tdDistBtn" onclick={abrirReparto}>⏱ Asignar tiempo total y repartirlo</button>
<div id="tdDist" class:open={td.reparto}>
  <div class="tdl">1 · Tiempo para los bloques (sin la cortina de salida)</div>
  <div class="row">{#each TOTALES as [s, txt] (s)}<button data-tdt={s} class:on={tTotal === s} onclick={() => { tTotal = s; textoTotal = TND_fmt(s); errorReparto = ''; }}>{txt}</button>{/each}<input type="text" id="tdTotIn" placeholder="m:ss" style="width:90px" value={textoTotal} oninput={e => { textoTotal = e.currentTarget.value; const v = TND_parseTime(textoTotal); tTotal = isFinite(v) ? v : 0; errorReparto = ''; }}></div>
  <div class="tdl">2 · Cortina de salida</div>
  <div id="tdCloseQ" style:display={vista.hayCortina ? null : 'none'}><div class="tdq">¿Cuántos segundos de cuenta regresiva tendrá la cortina de salida? Se suman al total.</div>
  <div class="row">{#each [5, 10, 15] as s (s)}<button data-tdc={s} class:on={tCortina === s} onclick={() => { tCortina = s; textoCortina = String(s); errorReparto = ''; }}>{s} s</button>{/each}<input type="number" id="tdCloseIn" min="1" max="60" style="width:80px" value={textoCortina} oninput={e => { textoCortina = e.currentTarget.value; tCortina = Math.max(1, Math.min(60, Math.round(+textoCortina || 0))) || 0; errorReparto = ''; }}> <span>segundos</span></div></div>
  <div id="tdCloseNo" class="hint" style:display={vista.hayCortina ? 'none' : null}>No hay una cortina de salida incluida (☑) en la tanda.</div>
  <div id="tdDistSum" class={td.reparto ? (vista.ok ? 'okk' : 'err') : ''}>{vista.txt}</div>
  <label class="tdchk"><input type="checkbox" id="tdKeep" bind:checked={mantener}> Mantener el total al agregar, quitar o desmarcar bloques</label>
  <div class="hint solopc">Reparto proporcional. <b>Autopromoción, Presentado por y Muro de auspiciadores reciben más tiempo.</b> Los bloques con 🔒 conservan su duración. Cada bloque recibe al menos lo necesario para que su animación se vea completa.</div>
  <div class="row"><button id="tdDistOk" class="go" disabled={!vista.ok} onclick={aplicarReparto}>✔ Aplicar reparto</button><button id="tdDistNo" onclick={() => (td.reparto = false)}>Cancelar</button></div>
</div>
</div>
<div class="tdl tdsep">Bloques<span class="solopc"> · clic en el nombre: con la tanda apagada se revisa solo en la VISTA PREVIA; encendida, sale al aire · ☑ = incluido en el modo automático</span></div>
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div id="tdList" bind:this={lista} onclick={clicLista} onpointerdown={bajar} onpointermove={mover} onpointerup={soltar} onpointercancel={soltar}>
  {#if Tt}
    {#each Tt.blocks! as b, i (b.id)}
      {@const sm = resumen(b, S && estadoDePartido(S, panel()?.tandaPid || ''))}
      <div class="bl" class:cur={aqui && i === p.idx} class:dis={!b.on} class:asking={td.ask === i} class:rev={!aqui && !!rev && i === rev.i} data-i={i}>
        <span class="grip" title="Arrastra para cambiar el orden">⠿</span><input type="checkbox" checked={b.on} title="Incluir en el modo automático"><div class="nm">{i + 1} · {nombre(b)}<small>{TND_def(b.type).name} · {TND_secs(b)} s{b.lock ? ' · fijo' : ''}</small>{#if TND_def(b.type).req}<em class="treq" class:no={TND_omitido(b, S)}>{TND_omitido(b, S) ? '⛔ Deshabilitado en el partido · se salta' : '✓ Habilitado en el partido'}</em>{/if}{#if sm}<em class="sum" title={sm}>{sm}</em>{/if}</div>
        {#if td.ask === i}<span class="ask">¿Eliminar? <button class="yes">Sí</button><button class="no">No</button></span>
        {:else}<button class="lk" class:on={!!b.lock} title={b.lock ? 'Duración fija (no se reparte)' : 'Fijar duración'}>{b.lock ? '🔒' : '🔓'}</button><button class="up" title="Subir">↑</button><button class="dn" title="Bajar">↓</button><button class="ed" title="Editar">✎</button><button class="del" title="Eliminar">🗑</button>{/if}
      </div>
    {/each}
  {/if}
</div>
<button id="tdNew" onclick={() => (td.plantillas = !td.plantillas)}>＋ Nuevo bloque desde plantilla</button>
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div id="tdTpl" class:open={td.plantillas} onclick={elegirPlantilla}>
  {#if td.plantillas && Tt}
    <div class="tg">Plantillas de auspiciadores</div><div class="tgrid">{#each TND_TPL as t, k (k)}<button class="tc" data-t="b{k}"><span class="ti">{t.ic}</span><b>{TND_def(t.type).name}</b><small>{t.desc}</small></button>{/each}</div>
    <div class="tg">Mis plantillas · se quitan en Recursos</div>{#if Tt.tpl.length}<div class="tgrid">{#each Tt.tpl as t, k (k)}<button class="tc" data-t="m{k}"><span class="ti">⭐</span><b>{t.label || TND_def(t.type).name}</b><small>{TND_def(t.type).name}</small></button>{/each}</div>{:else}<div class="hint">Aún no tienes. En ✏️ Editar bloques usa "💾 Guardar como plantilla" para reutilizar un aviso.</div>{/if}
    <div class="tg">Videos propios</div><div class="tgrid">{#each TND_VTYPES as k (k)}<button class="tc" data-t="o{k}"><span class="ti">{TND_def(k).ic}</span><b>{TND_def(k).name}</b><small>{k === 'vUser' ? ((S?.bib && S.bib.videos) || []).length + ' en Recursos · eliges uno' : ((TND_def(k).f[0][3] as unknown[]).length === 1 ? '1 versión' : (TND_def(k).f[0][3] as unknown[]).length + ' versiones · eliges una') + ' · ' + TND_secs(TND_block(k)) + ' s'}</small></button>{/each}</div>
    <div class="tg">Otros bloques</div><div class="tgrid">{#each TND_OTHER as k (k)}<button class="tc" data-t="o{k}"><span class="ti">{TND_def(k).ic}</span><b>{TND_def(k).name}</b></button>{/each}</div>
  {/if}
</div>
