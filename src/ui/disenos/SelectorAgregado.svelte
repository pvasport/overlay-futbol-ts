<!-- Tiempo agregado con una mano: un número a la vez; al detenerse se confirma (0 = sin tiempo agregado). -->
<script lang="ts">
  import { estado } from '../panel/contexto.svelte';
  import { tiempoAgregado } from '../panel/acciones';
  import Deslizador from './Deslizador.svelte';
  const S = $derived(estado());
  const actual = $derived(S ? S.added : 0);
</script>

<div class="dz-agr" data-dz="agregado">
  <div class="dz-tit">Tiempo agregado</div>
  <Deslizador n={16} valor={actual} etiqueta="Tiempo agregado" alParar={(i) => { if (i !== actual) tiempoAgregado(i); }}>
    {#snippet item(i)}<span class:on={i === actual} data-agr={i}>{i ? '+' + i : '0'}<small>{i ? (i === 1 ? 'minuto' : 'minutos') : 'sin agregado'}</small></span>{/snippet}
  </Deslizador>
</div>
