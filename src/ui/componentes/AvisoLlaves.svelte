<!-- Aviso bajo un texto que usa {llaves} que no existen en Recursos → Datos (en pantalla no se muestran). -->
<script lang="ts">
  import { estado } from '../panel/contexto.svelte';
  let { texto }: { texto: unknown } = $props();
  const f = $derived(BibliotecaRecursos.faltantes(texto, estado()));
</script>

{#if f.length}<small class="llaveaviso">⚠ {f.map(k => '{' + k + '}').join(' ')} no existe en Recursos → Datos: no se muestra en pantalla.</small>{/if}
