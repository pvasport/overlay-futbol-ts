<!-- Panel de control completo. Cada sección es un componente (src/ui/secciones/);
     las pestañas y su contenido se definen en datos.ts.
     Diseños (Sistema → Diseño del panel): Clásico, Consola y Táctil. Todos usan las MISMAS secciones
     (siempre montadas, así la música, la tanda y el código del panel siguen funcionando); los diseños nuevos
     agregan su pantalla "en vivo" (src/ui/disenos/) y cambian la navegación. -->
<script lang="ts">
  import Cabecera from './componentes/Cabecera.svelte';
  import Pestanas from './componentes/Pestanas.svelte';
  import Seccion from './componentes/Seccion.svelte';
  import AvisoBloqueo from './componentes/AvisoBloqueo.svelte';
  import Confirmacion from './componentes/Confirmacion.svelte';
  import Acceso from './componentes/Acceso.svelte';
  import Deshacer from './componentes/Deshacer.svelte';
  import Intrusos from './componentes/Intrusos.svelte';
  import VistasPrevias from './componentes/VistasPrevias.svelte';
  import VivoConsola from './disenos/VivoConsola.svelte';
  import VivoTactil from './disenos/VivoTactil.svelte';
  import NavInferior from './disenos/NavInferior.svelte';
  import { PESTANAS } from './datos';
  import { estado } from './panel/contexto.svelte';
  import { ui, guardarUI, apariencia, aplicarTema, disenoActivo } from './estado.svelte';

  $effect(() => aplicarTema(apariencia.tema));
  const activo = $derived(disenoActivo());
  const S = $derived(estado());
  $effect(() => { document.documentElement.dataset.diseno = activo; });
  /** "Todos los controles del partido" (diseños nuevos): abierto o cerrado, se recuerda. */
  /** Comentarista: vistas previas ocultas hacia el costado (las canchas usan todo el ancho). Se recuerda. */
  const lado = $derived(ui.tab === 'com' && !!ui.pvLado);
  function alternarLado(): void { ui.pvLado = !ui.pvLado; guardarUI(); }
  function alternarMas(e: Event): void { const o = (e.currentTarget as HTMLDetailsElement).open; if (!!ui.dzMas !== o) { ui.dzMas = o; guardarUI(); } }
</script>

<Cabecera />
<main class="dz-modo-{activo}">
  <div class="layout" class:pvlado={lado}>
    <div class="colmain">
      <Intrusos />
      <Pestanas />
      {#each PESTANAS as p (p.clave)}
        <div class="tabpanel" class:on={ui.tab === 'all' || ui.tab === p.clave} data-panel={p.clave} role="tabpanel">
          {#if p.clave === 'pre'}<AvisoBloqueo />{/if}
          {#if p.clave === 'live' && activo !== 'clasico'}
            <div class="wide dz-vivo">
              {#if activo === 'consola'}<VivoConsola />{:else}<VivoTactil />{/if}
            </div>
            <details class="wide dz-mas" open={!!ui.dzMas} ontoggle={alternarMas}>
              <summary>🎛 Todos los controles del partido <span>(goleadores, tarjetas, penales, campeón, tamaño del marcador, tiempo agregado…)</span></summary>
              <div class="dz-masgrid">
                {#each p.secciones.filter(s => !s.visible || (S && s.visible(S))) as s (s.clave)}
                  {#if s.sinMarco}<s.componente />{:else}<Seccion clave={s.clave} titulo={s.titulo} clase={s.clase}><s.componente /></Seccion>{/if}
                {/each}
              </div>
            </details>
          {:else}
            {#each p.secciones.filter(s => !s.visible || (S && s.visible(S))) as s (s.clave)}
              {#if s.sinMarco}<s.componente />{:else}<Seccion clave={s.clave} titulo={s.titulo} clase={s.clase}><s.componente /></Seccion>{/if}
            {/each}
          {/if}
        </div>
      {/each}
    </div>
    <VistasPrevias />
  </div>
  {#if ui.tab === 'com'}<button class="pvlado" data-pvlado title={lado ? 'Mostrar las vistas previas' : 'Ocultar las vistas previas hacia el costado'} onclick={alternarLado}>{lado ? '⟨ Vistas' : 'Ocultar vistas ⟩'}</button>{/if}
  {#if activo === 'tactil'}<NavInferior />{/if}
</main>
<Confirmacion />
<Acceso />
<Deshacer />
