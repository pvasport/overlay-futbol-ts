<!-- Overlay de OBS: un componente por gráfico, en el orden en que se apilan en pantalla (el último queda arriba).
     Solo el marcado: el dibujo en vivo y las animaciones siguen en src/overlay/ (TypeScript directo, por
     rendimiento en OBS), que encuentra cada elemento por su id. -->
<script lang="ts">
  import Marcador from './graficos/Marcador.svelte';
  import Gol from './graficos/Gol.svelte';
  import Presentacion from './graficos/Presentacion.svelte';
  import Resultado from './graficos/Resultado.svelte';
  import Holograma from './graficos/Holograma.svelte';
  import Campeon from './graficos/Campeon.svelte';
  import Formacion from './graficos/Formacion.svelte';
  import Penales from './graficos/Penales.svelte';
  import SinSala from './graficos/SinSala.svelte';
  import Lower from './graficos/Lower.svelte';
  import Personas from './graficos/Personas.svelte';
  import Tanda from './graficos/Tanda.svelte';
  import Cortina from './graficos/Cortina.svelte';
  import AhoraSuena from './graficos/AhoraSuena.svelte';
</script>

<Marcador />
<Gol />
<Presentacion />
<Resultado />
<Holograma />
<Campeon />
<Formacion />
<Penales />
<SinSala />
<Lower />
<Personas />
<Tanda />
<Cortina />
<AhoraSuena />
<!-- efecto de la botonera con video (arriba de todo; el audio lo toca el motor de música) -->
<div id="fx"><video id="fxv" muted playsinline preload="auto"></video></div>
