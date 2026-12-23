<!-- Foto de jugador junto a la formación, de un equipo: diseño, rostro (1–10 o al azar) y camiseta (colores del logo o
     propios, diseño, escudo y auspiciador). Se guarda por el nombre del equipo (L['cam:' + NOMBRE], auspiciador en
     L['aus:' + NOMBRE]) y sirve en todos sus partidos. También arma la imagen del partido activo que muestra el overlay
     (L['fj' + n] y su diseño en L['fjd' + n]). El dibujo: ../panel/camiseta.ts. -->
<script lang="ts">
  import { edicion, seguir, panel } from '../panel/contexto.svelte';
  import { equipo, reducirImagen } from '../panel/util';
  import { camDe, ajusteDe, claveEq, rostroDe, coloresLogo, armarFoto, FJ_DISENOS, FJ_PATRONES, ROSTROS, type PedidoFoto } from '../panel/camiseta';
  let { n }: { n: Lado } = $props();

  const E = $derived(edicion());
  const nom = $derived(E ? equipo(E, n).name : '');
  const cam = $derived(seguir(c => camDe(c.L, nom)));
  const logo = $derived(seguir(c => E ? teamLogo(E, c.L, n) : '') || '');
  const aus = $derived(seguir(c => urlSegura(c.L['aus:' + claveEq(nom)])) || '');
  let auto = $state<[string, string]>(['', '']);
  $effect(() => { const l = logo; coloresLogo(l).then(v => { if (l === logo) auto = v; }); });
  const c1 = $derived(cam?.c1 || auto[0] || '#1E4FB8'), c2 = $derived(cam?.c2 || auto[1] || '#FFFFFF');

  function guardar(cambio: Partial<FotoEquipo>): void {
    const c = panel(); if (!c || !claveEq(nom)) return;
    c.L['cam:' + claveEq(nom)] = JSON.stringify(Object.assign(camDe(c.L, nom), cambio)); c.commitLogos();
  }
  async function subirAus(e: Event): Promise<void> {
    const inp = e.currentTarget as HTMLInputElement, f = inp.files?.[0]; inp.value = '';
    const c = panel(); if (!c || !f || !claveEq(nom)) return;
    try { c.L['aus:' + claveEq(nom)] = await reducirImagen(f, 360, 'webp'); c.commitLogos(); } catch { c.toast('No se pudo leer esa imagen'); }
  }
  /** Cambia un ajuste del escudo (lg) o del auspiciador (au); sin cambio = vuelve a su lugar y tamaño. */
  function ajustar(k: 'lg' | 'au', cambio?: Partial<AjusteLogo>): void {
    if (cam) guardar({ [k]: cambio ? Object.assign({}, cam[k], cambio) : Object.assign(ajusteDe(), { o: cam[k].o, e: cam[k].e }) });
  }
  function quitarAus(): void { const c = panel(); if (c) { delete c.L['aus:' + claveEq(nom)]; c.commitLogos(); } }

  // vista previa del equipo que se edita, y la imagen del partido activo para el overlay (cualquiera sea el que se edita).
  // Solo se vuelve a armar si cambió algo de lo que la dibuja (el panel se redibuja con cada cambio del estado).
  const pedido = (x: FotoEquipo, partido: string, nombre: string, lg: string, au: string, a: [string, string]): PedidoFoto =>
    ({ rostro: rostroDe(x, partido, nombre), d: x.d, c1: x.c1 || a[0] || '#1E4FB8', c2: x.c2 || a[1] || '#FFFFFF', pat: x.pat, escudo: x.esc ? lg : '', aus: au, lg: x.lg, au: x.au });
  let previa = $state(''), clavePrevia = '', turno = 0;
  $effect(() => {
    const p = cam && cam.d && E ? pedido(cam, E.partidoActivo, nom, logo, aus, auto) : null, k = JSON.stringify(p);
    if (k === clavePrevia) return; clavePrevia = k;
    if (!p) { previa = ''; return; }
    const t = ++turno; armarFoto(p).then(u => { if (t === turno) previa = u; }).catch(() => {});
  });
  let claveAire = '', turnoAire = 0;
  $effect(() => {
    const c = seguir(cc => cc); if (!c) return;
    const S = c.S, t = equipo(S, n), x = camDe(c.L, t.name), lg = teamLogo(S, c.L, n), au = urlSegura(c.L['aus:' + claveEq(t.name)]) || '';
    const k = JSON.stringify([x, S.partidoActivo, claveEq(t.name), lg, au]);
    if (k === claveAire) return; claveAire = k;
    const v = ++turnoAire;
    (async () => {
      let u = '';
      if (x.d && claveEq(t.name)) {
        const a = x.c1 && x.c2 ? ['', ''] as [string, string] : await coloresLogo(lg);
        try { u = await armarFoto(pedido(x, S.partidoActivo, t.name, lg, au, a)); } catch { u = ''; }
      }
      if (v !== turnoAire) return;
      const d = u ? String(x.d) : '';
      if ((c.L['fj' + n] || '') === u && (c.L['fjd' + n] || '') === d) return;
      if (u) { c.L['fj' + n] = u; c.L['fjd' + n] = d; } else { delete c.L['fj' + n]; delete c.L['fjd' + n]; }
      c.commitLogos();
    })();
  });
</script>

{#snippet ajustes(k: 'lg' | 'au', a: AjusteLogo)}
  <div class="fjaj" data-fjaj={k + '-' + n}>
    <label class="chk"><input type="checkbox" data-fjest={k + '-' + n} checked={a.e} onchange={e => ajustar(k, { e: e.currentTarget.checked })}> Estampado en la tela</label>
    {#each [['o', 'Transparencia', 0, 70, '%'], ['x', 'Horizontal', -150, 150, ''], ['y', 'Vertical', -150, 150, ''], ['s', 'Tamaño', 50, 200, '%']] as const as [c, t, mn, mx, u] (c)}
      <label class="fjrg">{t} <b>{a[c]}{u}</b><input type="range" min={mn} max={mx} step="5" data-fjaj-r={c + '-' + k + '-' + n} value={a[c]} onchange={e => ajustar(k, { [c]: +e.currentTarget.value })}></label>
    {/each}
    {#if a.x || a.y || a.s !== 100}<button class="mini" data-fjajr={k + '-' + n} onclick={() => ajustar(k)}>↺ A su lugar</button>{/if}
  </div>
{/snippet}

{#if cam}
  <div class="fjcfg" data-fj={n}>
    <label class="fld">Jugador 3D
      <select data-j3d={n} value={cam.j3d} onchange={e => guardar({ j3d: e.currentTarget.value as FotoEquipo['j3d'] })}>
        <option value="">Ninguno</option><option value="celebra">🙌 Celebrando (brazos arriba)</option><option value="domina">⚽ Dominando el balón</option>
      </select></label>
    {#if cam.j3d}<small class="hint" style="margin:0">Va a la derecha de la formación, con los colores del equipo (en su lugar no va la foto).</small>{/if}
    <label class="fld">Foto de jugador
      <select data-fjd={n} value={cam.d} onchange={e => guardar({ d: +e.currentTarget.value })}>
        {#each FJ_DISENOS as [d, t] (d)}<option value={d}>{t}</option>{/each}
      </select></label>
    {#if cam.d}
      <label class="fld">Rostro
        <select data-fjr={n} value={cam.r} onchange={e => guardar({ r: +e.currentTarget.value })}>
          <option value={0}>🎲 Al azar (cambia en cada partido)</option>
          {#each Array.from({ length: ROSTROS }, (_, i) => i + 1) as r (r)}<option value={r}>Rostro {r}</option>{/each}
        </select></label>
      <label class="fld">Camiseta
        <select data-fjp={n} value={cam.pat} onchange={e => guardar({ pat: e.currentTarget.value })}>
          {#each FJ_PATRONES as [p, t] (p)}<option value={p}>{t}</option>{/each}
        </select></label>
      <div class="fjcol">
        {#each [['c1', 'Principal', c1], ['c2', 'Ribetes', c2]] as const as [k, t, v] (k)}
          <label class="fld">{t}<span class="fjc"><input type="color" data-fjc={k + '-' + n} value={v} onchange={e => guardar({ [k]: e.currentTarget.value.toUpperCase() })}>
            {#if cam[k]}<button class="mini" title="Volver al color del logo" data-fjcr={k + '-' + n} onclick={() => guardar({ [k]: '' })}>↺</button>{:else}<small>del logo</small>{/if}</span></label>
        {/each}
      </div>
      <label class="chk"><input type="checkbox" data-fjesc={n} checked={cam.esc} onchange={e => guardar({ esc: e.currentTarget.checked })}> Escudo en el pecho</label>
      {#if cam.esc}{@render ajustes('lg', cam.lg)}{/if}
      <div class="fjaus">
        <span>Auspiciador:</span>
        {#if aus}<img src={aus} alt="">{:else}<small>(vacío)</small>{/if}
        <label class="mini filebtn">{aus ? 'Cambiar' : 'Subir logo'}<input type="file" accept="image/*" hidden data-fjaus={n} onchange={subirAus}></label>
        {#if aus}<button class="mini warn" data-fjausx={n} onclick={quitarAus}>Quitar</button>{/if}
      </div>
      {#if aus}{@render ajustes('au', cam.au)}{/if}
      {#if previa}<img class="fjprev" data-fjprev={n} src={previa} alt="Vista previa">{/if}
    {/if}
  </div>
{/if}
