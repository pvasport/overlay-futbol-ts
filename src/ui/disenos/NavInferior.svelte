<!-- Diseño Táctil: barra inferior con 4 accesos; "Más" abre el resto de las pestañas. -->
<script lang="ts">
  import { ui, irA } from '../estado.svelte';
  let mas = $state(false);
  const PRINC = [
    { tab: 'live', txt: 'En vivo', ic: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2' },
    { tab: 'tanda', txt: 'Tanda', ic: 'M3 5h18v12H3zM8 21h8' },
    { tab: 'musica', txt: 'Música', ic: 'M9 18V5l12-2v13M6 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM18 13a3 3 0 1 0 0 6 3 3 0 0 0 0-6z' },
  ];
  const OTRAS = [
    { tab: 'pre', txt: '📋 Pre-Live' }, { tab: 'com', txt: '🎙 Comentarista' }, { tab: 'bib', txt: '📚 Recursos' }, { tab: 'sys', txt: '⚙️ Sistema' },
  ];
  const enMas = $derived(OTRAS.some(o => o.tab === ui.tab));
  function ir(tab: string, sec?: string): void { mas = false; irA(tab, sec); }
</script>

{#if mas}
  <div class="dz-hoja" role="dialog" aria-label="Más secciones">
    {#each OTRAS as o (o.tab)}<button class:on={ui.tab === o.tab} data-nav={o.tab} onclick={() => ir(o.tab)}>{o.txt}</button>{/each}
    <button data-nav="todo" onclick={() => ir('live', 'goles')}>🎛 Todos los controles del partido</button>
    <button class="dz-cerrar" onclick={() => (mas = false)}>Cerrar</button>
  </div>
{/if}
<nav class="dz-inferior" aria-label="Secciones del panel">
  {#each PRINC as p (p.tab)}
    <button class:on={ui.tab === p.tab} data-nav={p.tab} onclick={() => ir(p.tab)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={p.ic} /></svg>{p.txt}</button>
  {/each}
  <button class:on={enMas || mas} data-nav="mas" onclick={() => (mas = !mas)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>Más</button>
</nav>
