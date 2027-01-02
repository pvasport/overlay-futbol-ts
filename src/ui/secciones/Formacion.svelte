<!-- Pestaña Formación (antes "Comentarista"): todo lo de formación, alineación y suplentes en un solo lugar.
     · Prepartido: plantel, once titular, suplentes, fotos y la vista en pantalla (antes en Pre-Live → cada partido).
     · En vivo: la cancha del comentarista (cambios y tarjetas) y los goleadores, que son la misma lista de la
       pestaña En vivo (mismo estado: lo que se agrega o escribe en una se ve al tiro en la otra).
     Con la pestaña "todas" (pruebas) se muestran las dos vistas. -->
<script lang="ts">
  import { estado, partidoEditado } from '../panel/contexto.svelte';
  import { abrirPartido } from '../panel/partidos';
  import { ui, guardarUI } from '../estado.svelte';
  import Seccion from '../componentes/Seccion.svelte';
  import Formaciones from './Formaciones.svelte';
  import Comentarista from './Comentarista.svelte';
  import Goles from './Goles.svelte';
  const S = $derived(estado());
  const vivo = $derived(ui.fmv !== 'pre');
  const todas = $derived(ui.tab === 'all');
  const ed = $derived(S ? partidoEditado(S) : '');
  const conForm = $derived(S?.partidos.find(p => p.id === ed)?.form !== false);
</script>

<div class="seg">{#each [['pre', '📋 Prepartido'], ['vivo', '🔴 En vivo']] as [k, t] (k)}<button data-fmv={k} class:on={vivo === (k === 'vivo')} onclick={() => { ui.fmv = k; guardarUI(); }}>{t}</button>{/each}</div>
{#if !vivo || todas}
  {#if S && S.partidos.length > 1}<div class="row"><label for="fmPt">Partido</label><select id="fmPt" value={ed} onchange={e => abrirPartido(e.currentTarget.value)}>
    {#each S.partidos as p (p.id)}<option value={p.id}>{nombrePartido(datosDe(S, p.id)!)}{p.id === S.partidoActivo ? ' · activo' : ''}</option>{/each}</select></div>{/if}
  {#if conForm}<Seccion clave="formaciones" titulo="Formaciones" clase="wide"><Formaciones /></Seccion>
  {:else}<div class="hint">Este partido no usa formaciones.</div>{/if}
{/if}
{#if vivo || todas}
  <Seccion clave="comentarista" titulo="En cancha: cambios y tarjetas" clase="wide"><Comentarista /></Seccion>
  <Seccion clave="golesf" titulo="Goleadores" clase="wide"><Goles p="f" /></Seccion>
{/if}
