<!-- Cabecera: guardado, tema, bloqueo "Partido en curso", estado de OBS y de la conexión.
     En teléfono y iPad (B4a): título + usuario y Salir; debajo dos columnas (● Guardado / ● OBS y Partido / MQTT P·F) con DÍA/NOCHE al centro.
     El guardado, el candado y el estado de conexión los escribe el código del panel (por id); el indicador de OBS es Svelte. -->
<script lang="ts">
  import BotonTema from './BotonTema.svelte';
  import { vistaConexion } from '../panel/conexion.svelte';
  import { ui, guardarUI } from '../estado.svelte';
  import { acceso } from '../panel/acceso.svelte';
  import { panel } from '../panel/contexto.svelte';
  const cx = $derived(vistaConexion());
  const obs = $derived((cx?.boton.txt ?? '⚪ OBS').split(' '));   // [ícono, …texto]: en teléfono el ícono pasa a ser un punto de color
  const correo = $derived(acceso.usuario.split('@'));
  /** Clic en el indicador de OBS: abre Sistema → Conexión con OBS. */
  function verConexion(): void {
    ui.tab = 'sys'; guardarUI(); window.scrollTo({ top: 0 });
    setTimeout(() => document.querySelector('[data-sec="conexion"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  }
</script>

<header>
  <div class="cab-t"><h1>⚽ Panel de control<span class="cab-h1"> – Marcador</span></h1>{#if acceso.usuario}<span class="accus" class:off={!acceso.nubeOk} id="accUsuario" title={acceso.nube}><span class="acc-u">{acceso.nubeOk ? '☁ ' : '⚠ '}<span class="acc-n">{correo[0]}</span><span class="acc-d">{correo[1] ? '@' + correo[1] : ''}</span>{#if acceso.admin}<span class="acc-adm"><i>{' · '}</i>admin</span>{/if}</span><button id="accSalir" onclick={() => panel()?.salir()}>Salir</button></span>{/if}</div>
  <div class="cab-g"><span id="syncSt" class="sy" title="Estado del guardado"></span><BotonTema /><button id="lockBtn" class="lockb" title={'Bloqueo "Partido en curso": protege equipos, logos, textos y colores de cambios por error'}>🔓<span class="lk-l"> Pre-Live editable</span><span class="lk-c"> Partido</span></button><button id="obsSt" class={cx?.boton.cls ?? 'obs'} title={cx?.boton.title ?? 'Estado del overlay de OBS y de los servidores (clic para ver detalles)'} onclick={verConexion}><i class="ob-i">{obs[0]}{' '}</i>{obs.slice(1).join(' ')}<span class="obs-pts">{' ' + (cx?.boton.pts ?? '')}</span></button><span id="status" class="st">Conectando…</span><button class="cab-srv" title="Servidores MQTT: F público, P privado (verde conectado, rojo fuera de línea). Clic para ver detalles" aria-label="Servidores MQTT" onclick={verConexion}><small>MQTT</small>{#each cx?.circ ?? [] as b, i (i)}<b class:ok={b.ok} title={b.t}>{b.l}</b>{/each}</button></div>
</header>
