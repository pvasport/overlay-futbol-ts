<!-- Botón 🌙/☀️: modo noche o modo día del panel (el overlay de OBS no cambia). -->
<script lang="ts">
  import { apariencia, cambiarTema } from '../estado.svelte';
  const dia = $derived(apariencia.tema === 'dia');
</script>

<button id="temaBtn" class="temab" title={dia ? 'Modo día · cambiar a modo noche' : 'Modo noche · cambiar a modo día'} onclick={cambiarTema}><span class="tm-i">{dia ? '☀️' : '🌙'}</span><span class="tm-t">{dia ? 'DÍA' : 'NOCHE'}</span></button>
