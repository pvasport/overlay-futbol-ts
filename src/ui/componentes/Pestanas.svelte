<!-- Pestañas y barra con "Al aire", ＋ Crear partido (en Pre-Live) y ⇕ expandir/contraer todo. -->
<script lang="ts">
  import { ui, guardarUI, disenoActivo } from '../estado.svelte';
  import { PESTANAS } from '../datos';
  import { crearPartido, todoAbiertoPre, expandirPre } from '../panel/partidos';

  /** Teléfono/iPad (G4): título de grupo antes de estas pestañas; '' = solo una línea fina. */
  const GRUPOS: Record<string, string> = { pre: 'PARTIDO', tanda: 'PRODUCCIÓN', bib: '' };
  function abrir(clave: string): void { ui.tab = clave; guardarUI(); window.scrollTo({ top: 0 }); }
  /** Secciones de la pestaña abierta (o todas, en la vista 'all'). */
  function clavesVisibles(): string[] {
    return PESTANAS.filter(p => ui.tab === 'all' || p.clave === ui.tab).flatMap(p => p.secciones.map(s => s.clave));
  }
  /** En los diseños nuevos, la pestaña del partido es su pantalla "en vivo". */
  const etiqueta = (clave: string, txt: string) => (clave === 'live' && disenoActivo() === 'consola' ? '🎛 Consola' : clave === 'live' && disenoActivo() !== 'clasico' ? '🔴 En vivo' : txt);
  const conPre = $derived(ui.tab === 'pre' || ui.tab === 'all');
  /** ¿Está todo abierto? (en Pre-Live: la fila de un partido con todas sus partes). */
  const todoAbierto = $derived(clavesVisibles().every(k => k === 'partidos' || ui.secs[k] !== false) && (!conPre || todoAbiertoPre()));
  /** ⇕: si algo está cerrado, abre todo; si todo está abierto, cierra todo. */
  function alternarTodo(): void {
    const abrir = !todoAbierto;
    for (const k of clavesVisibles()) if (k !== 'partidos') ui.secs[k] = abrir;
    if (conPre) expandirPre(abrir); else guardarUI();
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_to_interactive_role -->
<nav class="tabs" role="tablist">
  {#each PESTANAS as p (p.clave)}
    {@const [ic, ...tx] = etiqueta(p.clave, p.etiqueta).split(' ')}
    {#if p.clave in GRUPOS}<i class="tb-g" data-g={GRUPOS[p.clave]} aria-hidden="true"></i>{/if}
    <button role="tab" data-tab={p.clave} class:on={ui.tab === p.clave} aria-selected={ui.tab === p.clave} onclick={() => abrir(p.clave)}><span class="tb-i">{ic}</span>{' ' + tx.join(' ')}{#if p.aire}<span class="airdot" title={p.aire}></span>{/if}</button>
  {/each}
</nav>
<div class="uibar"><span class="onair" id="onair"></span>{#if conPre}<button id="ptNuevo" onclick={() => crearPartido()}>＋ Crear partido</button>{/if}<button id="expandAll" class="icono" title={todoAbierto ? 'Contraer todo' : 'Expandir todo'} aria-label={todoAbierto ? 'Contraer todo' : 'Expandir todo'} onclick={alternarTodo}>⇕</button></div>
