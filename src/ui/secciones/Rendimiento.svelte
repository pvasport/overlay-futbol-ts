<!-- Sección "Rendimiento": modo liviano. -->
<script lang="ts">
  import { estado, cambiar } from '../panel/contexto.svelte';
  const S = $derived(estado());
</script>

<div class="row"><button id="liteTg" class="grow {S?.lite ? 'on' : ''}" onclick={() => cambiar(S => { S.lite = !S.lite; })}>⚡ Modo liviano</button></div>
<div class="hint">Apaga los efectos continuos del holograma (escaneo, parpadeo, giro y flotación) y de los hinchas del campeón (movimientos y banderas; el papel picado se reduce). Las entradas y salidas se mantienen. Úsalo si el computador o OBS se ponen lentos. En OBS también ayuda: fuente de navegador a 30 FPS, "Apagar la fuente cuando no está visible" y aceleración por hardware activada.</div>
