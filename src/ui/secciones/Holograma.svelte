<!-- Sección "Holograma (camino a la final)": estilo, posición, jugador 3D, orden de filas,
     rondas, goleadores y cuerpo técnico (con biblioteca de listas). -->
<script lang="ts">
  import { onMount, flushSync } from 'svelte';
  import { edicion as estado, seguir, cambiarEdicion as cambiar, panel, vistaPartido } from '../panel/contexto.svelte';
  import { equipo, LADOS, CTK } from '../panel/util';
  const S = $derived(estado());
  const mayus = (x: string) => (x || '').toLocaleUpperCase('es-CL');
  const solo = (v: string) => v.replace(/[^0-9]/g, '');
  /** Holograma del equipo (completa la estructura si falta). */
  function holo(S: Estado, n: Lado): Holograma {
    const t = equipo(S, n);
    t.holo = t.holo || ({} as Holograma); t.holo.path = t.holo.path || []; t.holo.scorers = t.holo.scorers || []; t.holo.staff = t.holo.staff || [];
    return t.holo;
  }

  // ---- estado del jugador 3D, leído desde la vista previa (misma página que OBS) ----
  let jugador = $state({ txt: '', cls: 'hpstat' });
  onMount(() => {
    const t = setInterval(() => {
      const fr = document.getElementById('pvf') as HTMLIFrameElement | null; if (!fr) return;
      let st = '';
      try { st = (fr.contentWindow as (Window & { P3D_STATUS?: string }) | null)?.P3D_STATUS || ''; } catch { /* otra página */ }
      const txt = !fr.getAttribute('src') ? 'Estado: abre la vista previa para verlo' : st === 'listo' ? '✔ Jugador 3D listo' : st === 'cargando' ? '⏳ Cargando modelo 3D…' : st.startsWith('error') ? '⚠ ' + st : 'Estado: en espera';
      jugador = { txt, cls: 'hpstat' + (st.startsWith('error') ? ' err' : st === 'listo' ? ' okk' : '') };
    }, 1000);
    return () => clearInterval(t);
  });

  // ---- orden de las filas (también ordena las categorías del panel) ----
  const filas = $derived(S ? holoRows(S) : HOLO_ROWS.map(([k]) => ({ k, on: true })));
  const nombreFila = (k: string) => HOLO_ROWS.find(h => h[0] === k)![1];
  function mover(k: string, d: number): void {
    cambiar(S => { const r = holoRows(S), i = r.findIndex(x => x.k === k), j = i + d; if (i < 0 || j < 0 || j >= r.length) return false; [r[i], r[j]] = [r[j], r[i]]; S.holoRows = r; });
  }
  function visible(k: string, el: HTMLInputElement): void {
    cambiar((S, c) => {
      const r = holoRows(S); r.find(x => x.k === k)!.on = el.checked;
      if (!r.some(x => x.on)) { el.checked = true; c.toast('Debe quedar al menos una fila visible'); return false; }
      S.holoRows = r;
    });
  }

  // ---- agregar / quitar / escribir ----
  function agregar(n: Lado, k: 'path' | 'scorers' | 'staff', b: HTMLElement): void {
    cambiar(S => {
      const H = holo(S, n);
      if (k === 'scorers') { if (H.scorers.length < 5) H.scorers.push({ name: '', goals: '' }); }
      else if (k === 'path') { if (H.path.length < 7) H.path.push({ round: '', rival: '', gf: '', gc: '', pen: '' }); }
      else H.staff.push({ role: '', name: '' });
    });
    flushSync();
    const ult = b.previousElementSibling?.lastElementChild; if (ult) ult.querySelector('input')?.focus();
  }
  function quitar(n: Lado, k: 'path' | 'scorers' | 'staff', i: number): void { cambiar(S => { holo(S, n)[k].splice(i, 1); }); }
  function ronda(n: Lado, i: number, k: keyof RondaCamino, el: HTMLInputElement, fin: boolean): void {
    const v = k === 'gf' || k === 'gc' ? solo(el.value) : fin ? mayus(el.value) : el.value;
    if (el.value !== v) el.value = v;
    cambiar(S => { const r = holo(S, n).path[i]; if (!r) return false; r[k] = v; }, false);
  }
  function goleador(n: Lado, i: number, k: 'name' | 'goals', el: HTMLInputElement, fin: boolean): void {
    const v = k === 'goals' ? solo(el.value) : fin ? mayus(el.value).replace(/^\s*\d{1,3}\s*[-.)·:]?\s+/, '') : el.value;
    if (el.value !== v) el.value = v;
    cambiar(S => { const x = holo(S, n).scorers[i]; if (!x) return false; x[k] = v; }, false);
  }
  function integrante(n: Lado, i: number, k: 'role' | 'name', el: HTMLInputElement | HTMLSelectElement, fin: boolean): void {
    const v = k === 'name' && fin ? mayus(el.value) : el.value;
    if (el.value !== v) el.value = v;
    cambiar(S => { const x = holo(S, n).staff[i]; if (!x) return false; x[k] = v; }, false);
  }

  // ---- cuerpo técnico: lista pegada y biblioteca ----
  /** El texto del cuerpo técnico no se toca mientras se escribe en él. */
  const textoCT = (n: Lado) => (el: HTMLTextAreaElement) => { const v = S ? staffText(holo(S, n).staff) : ''; if (document.activeElement !== el) el.value = v; };
  const nombresCT = $derived(seguir(c => Object.keys(c.LIB).filter(k => k.startsWith(CTK)).map(k => k.slice(CTK.length)).sort()) ?? []);
  let elegidaCT = $state<Record<number, string>>({});
  const listaCT = (n: Lado) => { const nm = elegidaCT[n], t = S ? equipo(S, n).name : ''; return nombresCT.includes(nm) ? nm : nombresCT.includes(t) ? t : nombresCT[0] || ''; };
  let guardado = $state<Record<number, boolean>>({});
  function guardarCT(n: Lado): void {
    const c = panel(); if (!c) return;
    const H = holo(vistaPartido(c.S), n);
    if (!H.staff.length) { c.toast('Primero pega o agrega el cuerpo técnico'); return; }
    c.LIB[CTK + equipo(vistaPartido(c.S), n).name] = staffText(H.staff); c.publicarListas();
    guardado[n] = true; setTimeout(() => (guardado[n] = false), 1500);
  }
  function cargarCT(n: Lado): void {
    const c = panel(); if (!c) return;
    const nm = listaCT(n);
    if (!c.LIB[CTK + nm]) { c.toast('No hay listas de cuerpo técnico guardadas'); return; }
    cambiar(S => { holo(S, n).staff = parseStaff(c.LIB[CTK + nm] as string); });
  }
  const estiloRonda: Record<string, string> = { round: 'width:110px;flex:none', rival: 'flex:1', gf: 'width:50px;flex:none', gc: 'width:50px;flex:none', pen: 'width:70px;flex:none' };
  const ayudaRonda: Record<string, string> = { round: 'Ronda', rival: 'Rival', gf: 'GF', gc: 'GC', pen: 'ej. 4-3' };
  const POS = [['left', '◧ Izquierda'], ['center', '▣ Centro'], ['right', '◨ Derecha']] as const;
</script>

<div class="optbar">
  <div class="opt"><span class="ol">Estilo</span><div class="seg"><button id="hgGlass" class={S && S.holoStyle !== 'solid' ? 'on' : ''} onclick={() => cambiar(S => { S.holoStyle = 'glass'; })}>Translúcido (OBS)</button><button id="hgSolid" class={S?.holoStyle === 'solid' ? 'on' : ''} onclick={() => cambiar(S => { S.holoStyle = 'solid'; })}>Sólido (chroma key)</button></div></div>
  <div class="opt"><span class="ol">Posición</span><div class="seg">{#each POS as [k, txt] (k)}<button data-hgpos={k} class={(S?.holoPos || 'left') === k ? 'on' : ''} onclick={() => cambiar(S => { S.holoPos = k; })}>{txt}</button>{/each}</div></div>
  <div class="opt"><span class="ol">Jugador 3D a un costado</span><div class="seg"><button id="hpOn" class={S && S.holoPlayer !== false ? 'on' : ''} onclick={() => cambiar(S => { S.holoPlayer = true; })}>🧍 Mostrar</button><button id="hpOff" class={S?.holoPlayer === false ? 'on' : ''} onclick={() => cambiar(S => { S.holoPlayer = false; })}>No mostrar</button></div><span id="hpStat" class={jugador.cls}>{jugador.txt}</span></div>
</div>
<div class="opt hgord"><span class="ol">Orden de las filas en pantalla</span><div id="hgRowsCfg">
  {#each filas as r, i (r.k)}
    <div class="hr{r.on ? '' : ' off'}" data-k={r.k}><b>{i + 1}</b><span>{nombreFila(r.k)}</span>
      <label title="Mostrar esta fila en pantalla"><input type="checkbox" data-hron={r.k} checked={r.on} onchange={e => visible(r.k, e.currentTarget)}>visible</label>
      <button data-hrmv="{r.k},-1" disabled={!i} title="Subir" onclick={() => mover(r.k, -1)}>↑</button><button data-hrmv="{r.k},1" disabled={i >= filas.length - 1} title="Bajar" onclick={() => mover(r.k, 1)}>↓</button></div>
  {/each}
</div></div>
<div class="cats" id="hgCats">
  <div class="cat head">{#each LADOS as n (n)}<div class="cc" data-hg={n}><b class="hgname">{S ? equipo(S, n).name : ''}</b></div>{/each}</div>
  {#each filas as f (f.k)}
    <div class="cat{f.on ? '' : ' off'}" data-hgrow={f.k}>
      {#if f.k === 'path'}
        <div class="cath">Rondas y rivales (hasta 7)</div>
        {#each LADOS as n (n)}
          {@const H = S ? holo(S, n) : null}
          <div class="cc" data-hg={n}><span class="ctn" data-n={n}>{S ? equipo(S, n).name : ''}</span><div class="hghead"><span style="width:110px">Ronda</span><span style="flex:1">Rival</span><span style="width:50px">GF</span><span style="width:50px">GC</span><span style="width:70px">Penales</span><span style="width:38px"></span></div>
            <div class="hgpath">{#if H}{#each H.path as r, i (i)}<div class="gr">{#each ['round', 'rival', 'gf', 'gc', 'pen'] as const as k (k)}<input type="text" value={r[k] ?? ''} placeholder={ayudaRonda[k]} style={estiloRonda[k]} oninput={e => ronda(n, i, k, e.currentTarget, false)} onchange={k === 'round' || k === 'rival' ? (e => ronda(n, i, k, e.currentTarget, true)) : undefined}>{/each}<button class="warn" style="padding:6px 10px" title="Quitar esta ronda" disabled={H.path.length <= 1} onclick={() => quitar(n, 'path', i)}>✕</button></div>{/each}{/if}</div>
            <button data-hgadd="path" class="addb" disabled={!!H && H.path.length >= 7} onclick={e => agregar(n, 'path', e.currentTarget)}>+ Agregar ronda</button></div>
        {/each}
      {:else if f.k === 'scorers'}
        <div class="cath">Goleadores (hasta 5)</div>
        {#each LADOS as n (n)}
          {@const H = S ? holo(S, n) : null}
          <div class="cc" data-hg={n}><span class="ctn" data-n={n}>{S ? equipo(S, n).name : ''}</span>
            <div class="hgscorers">{#if H}{#each H.scorers as x, i (i)}<div class="gr"><input type="text" value={x.name ?? ''} placeholder="Jugador" style="flex:1" list="dl{n}" oninput={e => goleador(n, i, 'name', e.currentTarget, false)} onchange={e => goleador(n, i, 'name', e.currentTarget, true)}><input type="text" value={x.goals ?? ''} placeholder="Goles" style="width:70px;flex:none" oninput={e => goleador(n, i, 'goals', e.currentTarget, false)}><button class="warn" style="padding:6px 10px" onclick={() => quitar(n, 'scorers', i)}>✕</button></div>{/each}{/if}</div>
            <button data-hgadd="scorers" class="addb" disabled={!!H && H.scorers.length >= 5} onclick={e => agregar(n, 'scorers', e.currentTarget)}>+ Agregar goleador</button></div>
        {/each}
      {:else}
        <div class="cath">Cuerpo técnico</div>
        {#each LADOS as n (n)}
          {@const H = S ? holo(S, n) : null}
          <div class="cc" data-hg={n}><span class="ctn" data-n={n}>{S ? equipo(S, n).name : ''}</span><textarea class="cttext" rows="4" placeholder={'Pega la lista, una persona por línea:\nDirector Técnico: Juan Pérez\nPedro Soto - Preparador Físico\nKinesiólogo Luis Rojas'} {@attach textoCT(n)} oninput={e => { const v = e.currentTarget.value; cambiar(S => { holo(S, n).staff = parseStaff(v); }, false); }} onchange={e => { const c = panel(); if (c) e.currentTarget.value = staffText(holo(vistaPartido(c.S), n).staff); }}></textarea>
            <div class="hgstaff">{#if H}{#each H.staff as x, i (i)}{@const roles = ([''] as string[]).concat(STAFF_ROLES, x.role && !(STAFF_ROLES as readonly string[]).includes(x.role) ? [x.role] : [])}<div class="gr"><select style="width:210px;flex:none" value={x.role || ''} onchange={e => integrante(n, i, 'role', e.currentTarget, true)}>{#each roles as r (r)}<option value={r}>{r || '— Cargo —'}</option>{/each}</select><input type="text" value={x.name ?? ''} placeholder="Nombre" style="flex:1" oninput={e => integrante(n, i, 'name', e.currentTarget, false)} onchange={e => integrante(n, i, 'name', e.currentTarget, true)}><button class="warn" style="padding:6px 10px" onclick={() => quitar(n, 'staff', i)}>✕</button></div>{/each}{/if}</div>
            <button data-hgadd="staff" class="addb" onclick={e => agregar(n, 'staff', e.currentTarget)}>+ Agregar integrante</button><div class="libr"><button data-ctsave onclick={() => guardarCT(n)}>{guardado[n] ? '✔ Guardado' : '💾 Guardar'}</button><select data-ctlib value={listaCT(n)} onchange={e => (elegidaCT[n] = e.currentTarget.value)}>{#if nombresCT.length}{#each nombresCT as nm (nm)}<option value={nm}>{nm}</option>{/each}{:else}<option value="">(sin listas guardadas)</option>{/if}</select><button data-ctload onclick={() => cargarCT(n)}>Cargar</button></div></div>
        {/each}
      {/if}
    </div>
  {/each}
</div>
<div class="hint">El jugador 3D aparece en el espacio libre junto al holograma, con la camiseta y el escudo del equipo (según sus "Colores 3D" en Equipos). GF y GC son los goles del equipo y del rival; en "Penales" escribe el resultado de la tanda (ej. 4-3) solo si se definió así. Cuerpo técnico: pega la lista (una persona por línea); el cargo se detecta solo si viene en la línea (también DT, PF, AT, PA, Kine) y si no, lo eliges. Los goleadores se eligen de la formación. Con "Orden de las filas" eliges qué va arriba y qué abajo, y puedes ocultar una fila.</div>
