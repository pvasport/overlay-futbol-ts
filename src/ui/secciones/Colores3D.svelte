<!-- Colores del jugador 3D de un equipo: camiseta, detalles (cuello y puños) y short y medias, con selector o escritos
     (#RRGGBB, R,G,B o rgb(R,G,B)), y degradado de la camiseta hacia los detalles. Se guardan por el nombre del equipo
     (L['c3d:' + NOMBRE]) y sirven en todos sus partidos; los que no se definen salen del logo (src/comun/colores.ts). -->
<script lang="ts">
  import { edicion, seguir, panel } from '../panel/contexto.svelte';
  import { equipo } from '../panel/util';
  let { n }: { n: Lado } = $props();

  const E = $derived(edicion());
  const nom = $derived(E ? equipo(E, n).name : '');
  const x = $derived(seguir(c => colores3dDe(c.L, nom)));
  const logo = $derived(seguir(c => E ? teamLogo(E, c.L, n) : '') || '');
  let auto = $state<[string, string]>(['', '']);
  $effect(() => { const l = logo; coloresDelLogo(l).then(v => { if (l === logo) auto = v; }); });
  const fin = $derived(x ? colores3dFinales(x, auto) : null);
  let malo = $state<Record<string, boolean>>({});

  function guardar(cambio: Partial<Colores3D>): void {
    const c = panel(); if (!c || !claveEquipo(nom)) return;
    c.L['c3d:' + claveEquipo(nom)] = JSON.stringify(Object.assign(colores3dDe(c.L, nom), cambio)); c.commitLogos();
  }
  function escribir(k: 'c1' | 'c2' | 'c3', txt: string): void {
    const v = colorDeTexto(txt); malo[k] = !v;
    if (v) guardar({ [k]: v });
  }
  const CAMPOS = [['c1', 'Camiseta'], ['c2', 'Detalles (cuello y puños)'], ['c3', 'Short y medias']] as const;
  const DIRS = [[0, '⬇ Vertical'], [90, '➡ Horizontal'], [45, '↘ Diagonal'], [135, '↗ Diagonal']] as const;
  const RAPIDOS = [['ANFA Quillota', { c1: '#2F62D0', c2: '#F2DA45', c3: '#1B3F93' }], ['Los Placeres', { c1: '#FFD21F', c2: '#1E8E3E', c3: '#1E8E3E' }]] as const;
  /** Ángulo del degradado (0 = de arriba abajo) en grados de CSS (0 = hacia arriba). */
  const fondo = (f: Colores3D) => f.g ? `linear-gradient(${(540 - f.a) % 360}deg, ${f.c1}, ${f.c2})` : f.c1;
</script>

{#if x && fin}
  <div class="c3d" data-c3d={n}>
    <div class="c3dhead">
      <span class="ol">Colores del jugador 3D</span>
      {#each RAPIDOS as [t, p] (t)}<button class="mini" data-c3dpre={t + '-' + n} onclick={() => { malo = {}; guardar({ ...p }); }}>{t}</button>{/each}
      {#if x.c1 || x.c2 || x.c3}<button class="mini" title="Volver a los colores del logo" data-c3dlogo={n} onclick={() => { malo = {}; guardar({ c1: '', c2: '', c3: '' }); }}>↺ Del logo</button>{/if}
    </div>
    <div class="c3dcuerpo">
      <div class="c3dcampos">
        {#each CAMPOS as [k, t] (k)}
          <div class="c3drow">
            <span class="c3dlbl">{t}{#if !x[k]} <small>{k === 'c3' ? 'según la camiseta' : 'del logo'}</small>{/if}</span>
            <input type="color" data-c3dc={k + '-' + n} value={fin[k]} onchange={e => { malo[k] = false; guardar({ [k]: e.currentTarget.value.toUpperCase() }); }}>
            <input type="text" class:malo={malo[k]} data-c3dt={k + '-' + n} value={fin[k]} maxlength="20" placeholder="#RRGGBB o R,G,B" onchange={e => escribir(k, e.currentTarget.value)}>
          </div>
        {/each}
        {#if malo.c1 || malo.c2 || malo.c3}<small class="c3derr" data-c3derr={n}>Código no válido: usa #1E4FB8, 30,79,184 o rgb(30,79,184)</small>{/if}
        <label class="chk"><input type="checkbox" data-c3dg={n} checked={x.g} onchange={e => guardar({ g: e.currentTarget.checked })}> Degradado en la camiseta (de Camiseta a Detalles)</label>
        {#if x.g}
          <div class="c3ddir">
            {#each DIRS as [a, t] (a)}<button class="mini{x.a === a ? ' on' : ''}" data-c3da={a + '-' + n} onclick={() => guardar({ a })}>{t}</button>{/each}
            <label class="fjrg">Ángulo <b>{x.a}°</b><input type="range" min="0" max="355" step="5" data-c3dang={n} value={x.a} onchange={e => guardar({ a: +e.currentTarget.value })}></label>
          </div>
        {/if}
      </div>
      <div class="c3dm" data-c3dm={n} title="Así se ve la camiseta">
        <i class="cam" style:background={fondo(fin)}></i><i class="cue" style:background={fin.c2}></i><i class="sho" style:background={fin.c3}></i>
      </div>
    </div>
  </div>
{/if}
