<!-- Selector de una mano: un cuadro que muestra un elemento a la vez; se desliza a los lados (o con las flechas)
     y, cuando se detiene, avisa cuál quedó al centro (alParar). Sigue solo a "valor" si nadie lo está moviendo.
     Lo usan el tiempo agregado y la música de la Consola. -->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  let { n, valor, alParar, etiqueta, item, puntos }: {
    n: number; valor: number; alParar: (i: number) => void; etiqueta: string;
    item: Snippet<[number]>; puntos?: Snippet<[number]>;
  } = $props();
  let caja: HTMLDivElement | undefined = $state();
  let visto = $state(0);          // elemento centrado ahora (mientras se desliza)
  let tocando = false, tParo = 0, propio = 0, meta = 0;
  const pos = () => caja ? Math.max(0, Math.min(n - 1, Math.round(caja.scrollLeft / Math.max(1, caja.clientWidth)))) : 0;
  /** Lleva el cuadro a un elemento sin avisar (cambios de afuera) o, con "suave", como paso de las flechas. */
  function ir(i: number, suave = false): void {
    if (!caja) return;
    if (!suave) propio = Date.now();
    visto = i; caja.scrollTo({ left: i * caja.clientWidth, behavior: suave ? 'smooth' : 'instant' });
  }
  /** Se detuvo: avisa el elemento que quedó al centro. */
  function programar(): void { clearTimeout(tParo); tParo = window.setTimeout(() => { tParo = 0; if (tocando || !caja) return; visto = pos(); alParar(visto); }, 450); }
  function alDeslizar(): void { visto = pos(); if (Date.now() - propio > 120 && !tocando) programar(); }
  function paso(d: number): void { meta = Math.max(0, Math.min(n - 1, (tParo ? meta : pos()) + d)); ir(meta, true); programar(); }
  $effect(() => { const a = valor; untrack(() => { if (caja && !tocando && !tParo && pos() !== a) ir(a); }); });
  $effect(() => { if (!caja) return; untrack(() => ir(valor)); const r = () => ir(untrack(() => valor)); window.addEventListener('resize', r); return () => window.removeEventListener('resize', r); });
</script>

<div class="dz-agr-fila">
  <button class="dz-agr-f" aria-label="Anterior" disabled={visto <= 0} onclick={() => paso(-1)}>‹</button>
  <div class="dz-agr-caja" bind:this={caja} role="slider" tabindex="0" aria-label={etiqueta} aria-valuemin={0} aria-valuemax={n - 1} aria-valuenow={visto}
    onscroll={alDeslizar} ontouchstart={() => { tocando = true; clearTimeout(tParo); tParo = 0; }} ontouchend={() => { tocando = false; programar(); }}
    onkeydown={(e) => { if (e.key === 'ArrowRight') paso(1); else if (e.key === 'ArrowLeft') paso(-1); }}>
    {#each { length: n } as _, i (i)}{@render item(i)}{/each}
  </div>
  <button class="dz-agr-f" aria-label="Siguiente" disabled={visto >= n - 1} onclick={() => paso(1)}>›</button>
</div>
{@render puntos?.(visto)}
