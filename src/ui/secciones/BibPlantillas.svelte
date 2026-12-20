<!-- Recursos → Plantillas de tanda: bloques guardados con "💾 Guardar como plantilla"; los usan todas las tandas
     (＋ Nuevo bloque desde plantilla). Aquí se ven y se quitan. -->
<script lang="ts">
  import { panel } from '../panel/contexto.svelte';
  import { tandaFoto, publicar } from '../panel/tanda.svelte';
  const tpl = $derived(tandaFoto()?.tpl ?? []);
  function quitar(i: number): void { const c = panel(); if (c?.TT) { c.TT.tpl.splice(i, 1); publicar(); } }
</script>

<div id="bibTpl" class="bibvids">
  {#each tpl as t, i (i)}
    <div class="it">⭐<span><b>{t.label || TND_def(t.type).name}</b><small>{TND_def(t.type).name}</small></span><button data-bibtpldel={i} class="warn mini" onclick={() => quitar(i)}>✕</button></div>
  {:else}
    <div class="hint">Aún no hay plantillas. En Tanda → ✏️ Editar bloques usa "💾 Guardar como plantilla" para reutilizar un aviso.</div>
  {/each}
</div>
