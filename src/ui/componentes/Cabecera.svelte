<!-- Cabecera: guardado, tema, bloqueo "Partido en curso", estado de OBS y de la conexión.
     En teléfono y iPad va en tres líneas: título · guardado | usuario … DÍA/NOCHE | Partido · OBS … círculos F/P por servidor.
     El guardado, el candado y el estado de conexión los escribe el código del panel (por id); el indicador de OBS es Svelte. -->
<script lang="ts">
  import BotonTema from './BotonTema.svelte';
  import { vistaConexion } from '../panel/conexion.svelte';
  import { ui, guardarUI } from '../estado.svelte';
  import { acceso } from '../panel/acceso.svelte';
  import { panel } from '../panel/contexto.svelte';
  const cx = $derived(vistaConexion());
  /** Clic en el indicador de OBS: abre Sistema → Conexión con OBS. */
  function verConexion(): void {
    ui.tab = 'sys'; guardarUI(); window.scrollTo({ top: 0 });
    setTimeout(() => document.querySelector('[data-sec="conexion"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  }
</script>

<header>
  <h1>⚽ Panel de control – Marcador</h1>
  <div class="cab-f"><span id="syncSt" class="sy" title="Estado del guardado"></span>{#if acceso.usuario}<i class="cab-sep">|</i><span class="accus" class:off={!acceso.nubeOk} id="accUsuario" title={acceso.nube}>{acceso.nubeOk ? '☁' : '⚠'} {acceso.usuario}{acceso.admin ? ' · admin' : ''}<button id="accSalir" onclick={() => panel()?.salir()}>Salir</button></span>{/if}<span class="cab-der"><BotonTema /><i class="cab-sep">|</i><button id="lockBtn" class="lockb" title={'Bloqueo "Partido en curso": protege equipos, logos, textos y colores de cambios por error'}>🔓<span class="lk-l"> Pre-Live editable</span><span class="lk-c"> Partido</span></button></span></div>
  <div class="cab-f"><button id="obsSt" class={cx?.boton.cls ?? 'obs'} title={cx?.boton.title ?? 'Estado del overlay de OBS y de los servidores (clic para ver detalles)'} onclick={verConexion}>{cx?.boton.txt ?? '⚪ OBS'}<span class="obs-pts">{' ' + (cx?.boton.pts ?? '')}</span></button><span id="status" class="st">Conectando…</span><button class="cab-srv" title="Servidores MQTT: F público, P privado (verde conectado, rojo fuera de línea). Clic para ver detalles" aria-label="Servidores MQTT" onclick={verConexion}>{#each cx?.circ ?? [] as b, i (i)}<b class:ok={b.ok} title={b.t}>{b.l}</b>{/each}</button></div>
</header>
