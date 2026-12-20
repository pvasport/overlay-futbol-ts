<!-- Colores del jugador 3D de un equipo: camiseta, short y medias (cada una con su color y degradado opcional hacia un
     segundo color) y detalles (cuello y puños). Con selector o escritos (#RRGGBB, R,G,B o rgb(R,G,B)). Se guardan por
     el nombre del equipo (L['c3d:' + NOMBRE]) y sirven en todos sus partidos; lo que no se define sale del logo o de
     otra prenda (src/comun/colores.ts). -->
<script lang="ts">
  import { edicion, seguir, panel } from '../panel/contexto.svelte';
  import { equipo } from '../panel/util';
  let { n }: { n: Lado } = $props();

  type Pieza = 'cam' | 'sho' | 'med';
  type Campo = Pieza | 'det' | 'cam2' | 'sho2' | 'med2';
  const E = $derived(edicion());
  const nom = $derived(E ? equipo(E, n).name : '');
  const x = $derived(seguir(c => colores3dDe(c.L, nom)));
  const logo = $derived(seguir(c => E ? teamLogo(E, c.L, n) : '') || '');
  let auto = $state<[string, string]>(['', '']);
  $effect(() => { const l = logo; coloresDelLogo(l).then(v => { if (l === logo) auto = v; }); });
  const fin = $derived(x ? colores3dFinales(x, auto) : null);
  let malo = $state<Record<string, boolean>>({});

  const pieza = (k: Campo) => k.slice(0, 3) as Pieza;
  const leer = (y: Colores3D, k: Campo): string => k === 'det' ? y.det : k.length > 3 ? y[pieza(k)].c2 : y[pieza(k)].c;
  function guardar(f: (y: Colores3D) => void): void {
    const c = panel(); if (!c || !claveEquipo(nom)) return;
    const y = colores3dDe(c.L, nom); f(y);
    c.L['c3d:' + claveEquipo(nom)] = JSON.stringify(y); c.commitLogos();
  }
  function escribir(k: Campo, txt: string): void {
    const v = colorDeTexto(txt); malo[k] = !v;
    if (v) guardar(y => { if (k === 'det') y.det = v; else if (k.length > 3) y[pieza(k)].c2 = v; else y[pieza(k)].c = v; });
  }
  function todoDelLogo(): void {
    malo = {};
    guardar(y => { y.det = ''; for (const p of [y.cam, y.sho, y.med]) { p.c = ''; p.c2 = ''; } });
  }
  const DIRS = [[0, '⬇ Vertical'], [90, '➡ Horizontal'], [45, '↘ Diagonal'], [135, '↗ Diagonal']] as const;
  const definido = (y: Colores3D) => !!(y.det || [y.cam, y.sho, y.med].some(p => p.c || p.c2));
</script>

{#snippet color(k: Campo, t: string, omision: string)}
  <label class="fjc c3dlbl">{t}{#if x && !leer(x, k)}<small>{omision}</small>{/if}
    <input type="color" data-c3dc={k + '-' + n} value={fin ? leer(fin, k) : '#000000'} onchange={e => escribir(k, e.currentTarget.value)}>
    <input type="text" class:malo={malo[k]} data-c3dt={k + '-' + n} value={fin ? leer(fin, k) : ''} placeholder="#RRGGBB o R,G,B" onchange={e => escribir(k, e.currentTarget.value)}></label>
{/snippet}

{#snippet prenda(p: Pieza, t: string, omision: string)}
  {#if x && fin}
    {@render color(p, t, omision)}
    <label class="chk"><input type="checkbox" data-c3dg={p + '-' + n} checked={x[p].g} onchange={e => { const g = e.currentTarget.checked; guardar(y => { y[p].g = g; }); }}> Degradado</label>
    {#if x[p].g}
      {@render color((p + '2') as Campo, 'Segundo color', 'como Detalles')}
      <div class="fjc">{#each DIRS as [a, tt] (a)}<button class="mini{x[p].a === a ? ' on' : ''}" data-c3da={a + '-' + p + '-' + n} onclick={() => guardar(y => { y[p].a = a; })}>{tt}</button>{/each}</div>
      <label class="fjrg">Ángulo <b>{x[p].a}°</b><input type="range" min="0" max="355" step="5" data-c3dang={p + '-' + n} value={x[p].a} onchange={e => { const v = +e.currentTarget.value; guardar(y => { y[p].a = v; }); }}></label>
      <i class="c3dm" data-c3dm={p + '-' + n} style:background="linear-gradient({(540 - x[p].a) % 360}deg, {fin[p].c}, {fin[p].c2})"></i>
    {/if}
  {/if}
{/snippet}

{#if x && fin}
  <div class="c3d fjcfg" data-c3d={n}>
    <div class="fjc"><span class="ol">Colores del jugador 3D</span>
      {#if definido(x)}<button class="mini" title="Volver a los colores del logo" data-c3dlogo={n} onclick={todoDelLogo}>↺ Del logo</button>{/if}</div>
    {@render prenda('cam', 'Camiseta', 'del logo')}
    {@render color('det', 'Detalles (cuello y puños)', 'del logo')}
    {@render prenda('sho', 'Short', 'según la camiseta')}
    {@render prenda('med', 'Medias', 'igual al short')}
    {#if Object.values(malo).some(Boolean)}<small class="malo" data-c3derr={n}>Código no válido: usa #1E4FB8, 30,79,184 o rgb(30,79,184)</small>{/if}
  </div>
{/if}
