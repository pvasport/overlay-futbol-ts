<!-- Tanda → Editar bloques: bloque elegido, acciones (ver, duplicar, eliminar, plantilla, copiar a otro perfil),
     nombre, duración y los campos propios de cada tipo de bloque. -->
<script lang="ts">
  import { panel } from '../../panel/contexto.svelte';
  import BotonConfirmar from '../../componentes/BotonConfirmar.svelte';
  import CampoBloque from './CampoBloque.svelte';
  import { td, tandaFoto, estado, perfil, nombre, campeonTxt, mostrar, alternarVistaPrevia, MODO_ANTIGUO, esActiva, eliminar, mantenerTotal, publicar, avisar, leerRutaTanda, ponerRutaTanda } from '../../panel/tanda.svelte';
  const S = $derived(estado());
  const Tt = $derived(tandaFoto());
  // si se borró el último bloque, el editor pasa al anterior
  $effect(() => { if (Tt && td.ed >= Tt.blocks!.length) td.ed = Math.max(0, Tt.blocks!.length - 1); });
  const b = $derived(Tt ? Tt.blocks![Math.min(td.ed, Tt.blocks!.length - 1)] ?? null : null);
  const esVideo = $derived(!!b && TND_VTYPES.includes(b.type));
  /** La duración la fijan el video o los campos del bloque (cuenta regresiva, cortina de salida): se muestra, no se edita. */
  const durFija = $derived(!b ? '' : esVideo ? 'Dura lo que dura el video' : TND_def(b.type).durPropia || '');
  const ayuda = $derived.by(() => {   // texto de ayuda del bloque (en créditos: cuánto dura según la velocidad elegida)
    if (!b) return '';
    let t = TND_def(b.type).sync ? '🔗 ' + TND_def(b.type).sync : '';
    if (b.type === 'credits') { const R = TND_roll(b); t += ` Con la velocidad elegida, el texto tarda ${Math.round(R.secs)} s en pasar completo y el bloque dura ${TND_secs(b)} s.`; }
    return t;
  });
  /** Bloque real que se está editando. */
  const real = (): BloqueTanda | null => panel()?.TT?.blocks?.[td.ed] ?? null;
  /** Vista Previa encendida (td.tic: se revisa con el seguimiento de la tanda). */
  const vistaPrevia = $derived((td.tic, !!panel()?.revision()));
  const alAire = $derived(MODO_ANTIGUO || !!(S && Tt && S.tanda?.on && esActiva() && panel()?.TA && !TND_plan(panel()!.TA, S, (td.tic, panel()?.ahora() ?? Date.now())).ended && (S.tanda.prof || 'ent') === perfil()));
  // ---- guardado de la tanda: cada cambio se guarda solo; el botón lo fuerza y lo comprueba en la nube ----
  const g = $derived((td.tic, panel()?.tandaGuardado() ?? null));
  const hora = (t: number) => new Date(t).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
  const guardadoTxt = $derived(!g ? '' : g.servidor === 'off' ? '⚠ Sin conexión · el cambio quedó en este equipo y se envía al reconectar'
    : g.servidor === 'pend' || g.nube === 'pend' ? '⏳ Guardando…'
    : g.nube === 'error' ? '⚠ Sin guardar en la nube: ' + g.error + ' · se reintenta'
    : g.nube === 'sin' ? '✓ Guardado en el servidor (sin sesión iniciada: no va a la nube)'
    : '✓ Guardado en la nube' + (g.at ? ' · ' + hora(g.at) : ''));
  let resultado = $state<{ ok: boolean; msg: string } | null>(null), guardando = $state(false), rT = 0;
  async function guardarAhora(): Promise<void> {
    const c = panel(); if (!c || guardando) return;
    guardando = true; clearTimeout(rT);
    try { resultado = await c.tandaGuardarAhora(); } finally { guardando = false; rT = setTimeout(() => (resultado = null), 6000) as unknown as number; }
  }
  // con la Vista Previa encendida, muestra el bloque que se está editando
  $effect(() => { const i = td.ed, c = panel(), rv = vistaPrevia ? c?.revision() : null; if (c && rv && rv.i !== i) c.revisarBloque(i); });

  function duplicar(): void {
    const c = panel(), x = real(); if (!c || !x) return;
    const k = JSON.parse(JSON.stringify(x)); k.id = TND_id(); k.label = nombre(k) + ' (copia)'; k.lock = false;
    c.TT!.blocks!.splice(td.ed + 1, 0, k); mantenerTotal(); td.ed++; td.ask = -1; publicar(true);
  }
  function copiarA(to: string, sel: HTMLSelectElement): void {
    sel.value = ''; const c = panel(), x = real(); if (!c || !x || !to || !c.TT!.profiles[to as PerfilTanda]) return;
    const k = JSON.parse(JSON.stringify(x)); k.id = TND_id(); k.lock = false; c.TT!.profiles[to as PerfilTanda].blocks.push(k);
    publicar(true); avisar(`«${nombre(k)}» copiado al final del perfil ${TND_PNAME[to as PerfilTanda]}.`);
  }
  function guardarPlantilla(): void {
    const c = panel(), x = real(); if (!c || !x) return;
    const k = JSON.parse(JSON.stringify(x)); k.label = nombre(k); c.TT!.tpl.push(k); publicar(); avisar(`«${k.label}» guardado en Recursos → Plantillas de tanda.`);
  }
  function duracionFija(): void {
    const c = panel(), x = real(); if (!c || !x) return;
    if (c.TT!.g.keepTotal && x.type !== 'close') { x.lock = true; mantenerTotal(); publicar(); avisar('Este bloque quedó con duración fija 🔒 y el resto se repartió para mantener el total.'); }
  }

  // ---- campos (por data-tdp, igual para todos los tipos de bloque) ----
  function escribir(ev: Event): void {
    const el = ev.target as HTMLInputElement, p = el.dataset.tdp; if (!p) return;
    const x = real(); if (!x) return;
    let v: string | number = el.value;
    if (el.type === 'number') {   // dentro de su mínimo y máximo (vacío o a medio escribir: se espera)
      if (el.value === '' || !Number.isFinite(+el.value)) return;
      v = Math.min(+(el.max || Infinity), Math.max(+(el.min || -Infinity), Math.round(+el.value)));
    }
    ponerRutaTanda(x, p, v); publicar();
  }
  function clic(ev: MouseEvent): void {
    const t = ev.target as HTMLElement, c = panel(), x = real(); if (!c || !x) return;
    if (t.matches('.rm')) { ponerRutaTanda(x, t.closest<HTMLElement>('.imgf')!.dataset.tdp!, ''); publicar(); }
    if (t.matches('.bibpk')) { const box = t.closest<HTMLElement>('.imgf')!, i = td.ed; c.elegirDeBiblioteca(t, (_u, ref) => { const y = panel()?.TT?.blocks?.[i]; if (y) { ponerRutaTanda(y, box.dataset.tdp!, ref); publicar(); } }); }
    if (t.dataset.addi) { const arr = leerRutaTanda(x, t.dataset.addi), tpl = JSON.parse(JSON.stringify(arr[arr.length - 1] || {})); Object.keys(tpl).forEach(k => (tpl[k] = k === 'icon' ? '⭐' : '')); arr.push(tpl); publicar(); }
    if (t.dataset.rmi) { const [p, j] = t.dataset.rmi.split('|'); leerRutaTanda(x, p).splice(+j, 1); publicar(); }
    if (t.dataset.mv) { const [p, j, d] = t.dataset.mv.split('|'), a = leerRutaTanda(x, p), i = +j, k = i + +d; if (k < 0 || k >= a.length) return; [a[i], a[k]] = [a[k], a[i]]; publicar(); }
  }
</script>

<div class="tdf"><label>Bloque a editar</label><select id="tdSel" value={String(td.ed)} onchange={e => (td.ed = +e.currentTarget.value)}>{#if Tt}{#each Tt.blocks! as x, i (x.id)}<option value={String(i)}>{i + 1} · {nombre(x)}</option>{/each}{/if}</select></div>
<div class="row">{#if alAire}<button id="tdView" onclick={() => mostrar(td.ed)}>📺 Poner al aire</button>{:else}<button id="tdView" class="tgl" class:on={vistaPrevia} aria-pressed={vistaPrevia} title="Muestra el bloque que editas en la Vista Previa (no sale al aire). Se apaga solo con este botón." onclick={alternarVistaPrevia}>👁 Vista Previa {vistaPrevia ? '· encendida' : '· apagada'}</button>{/if}<button id="tdDup" onclick={duplicar}>⧉ Duplicar</button><BotonConfirmar id="tdDel" class="warn" accion={() => eliminar(td.ed)}>🗑 Eliminar</BotonConfirmar><button id="tdSaveTpl" onclick={guardarPlantilla}>💾 Guardar como plantilla</button><select id="tdCopyTo" title="Copiar este bloque a otro perfil" onchange={e => copiarA(e.currentTarget.value, e.currentTarget)}><option value="">📋 Copiar a otro perfil…</option>{#each TND_PROFS.filter(([k]) => k !== perfil()) as [k, n, ic] (k)}<option value={k}>{ic} {n}</option>{/each}</select></div>
<div class="row tdguarda"><span id="tdGuardado" class:mal={resultado ? !resultado.ok : !!g && (g.servidor === 'off' || g.nube === 'error')}>{resultado ? (resultado.ok ? '✓ ' : '⚠ ') + resultado.msg : guardadoTxt}</span><button id="tdGuardar" disabled={guardando} onclick={guardarAhora}>{guardando ? '⏳ Guardando…' : '☁ Guardar'}</button></div>
<div class="tdcols"><div class="tdf"><label>Nombre en la lista</label><input type="text" id="tdLabel" value={b?.label ?? ''} placeholder={b ? TND_def(b.type).name : ''} oninput={e => { const x = real(); if (x) { x.label = e.currentTarget.value; publicar(); } }}></div><div class="tdf"><label>Duración en modo automático (seg)</label><input type="number" id="tdDur" min="2" max="120" value={b ? String(durFija ? TND_secs(b) : b.dur) : ''} disabled={!!durFija} title={durFija} oninput={e => { const x = real(); if (x) { x.dur = Math.max(2, +e.currentTarget.value || 8); publicar(); } }} onchange={duracionFija}>{#if durFija}<small id="tdDurFija" class="hint" style="margin:0">{durFija}: {TND_fmt(TND_secs(b!))}</small>{/if}</div></div>
<div id="tdSync" class="hint">{ayuda}</div>
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div id="tdFields" oninput={escribir} onclick={clic}>
  {#if b}
    {#key b.id}
      {#each TND_def(b.type).f as f (f[0])}<CampoBloque {f} v={b[f[0]]} ruta="" />{/each}
      {#if TND_VTYPES.includes(b.type) && b.clip === AMB_TUNEL.clip}
        <button id="tdAmb" class="tgl" class:on={b.amb !== false} aria-pressed={b.amb !== false} title="Al empezar este video entra el ambiente Neutro 1 al 50 % (en cualquier tanda)"
          onclick={e => { e.stopPropagation(); const x = real(); if (x) { x.amb = x.amb === false; publicar(); } }}>🔊 Con ambiente {b.amb !== false ? '· sí' : '· no'}</button>
      {/if}
      {#if b.type === 'champ'}{@const n = S ? TND_champN(b, S) : 0}<div id="tdChampHint" class:warn={!n}>Saldrá como campeón: {campeonTxt(b, S) || '—'}</div>{/if}
    {/key}
  {/if}
</div>
