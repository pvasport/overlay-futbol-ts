<!-- Sección "Rendimiento": modo liviano. -->
<script lang="ts">
  import { estado, cambiar } from '../panel/contexto.svelte';
  const S = $derived(estado());
</script>

<div class="row"><button id="liteTg" class="grow {S?.lite ? 'on' : ''}" onclick={() => cambiar(S => { S.lite = !S.lite; })}>⚡ Modo liviano</button></div>
<div class="hint">Apaga los efectos continuos del holograma y del campeón (el papel picado se reduce); entradas y salidas se mantienen. Úsalo si el computador u OBS van lentos. En OBS ayuda: navegador a 30 FPS, "Apagar la fuente cuando no está visible" y aceleración por hardware.</div>
