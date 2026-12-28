<!-- Sección "Textos": textos del partido y galería de logos del torneo (se suben en Recursos). -->
<script lang="ts">
  import { seguir, cambiarEdicion as cambiar, vistaPartido } from '../panel/contexto.svelte';
  import Campo from '../componentes/Campo.svelte';
  // Galería = logos de asociaciones y torneos incluidos en el código (más «Sin asociación»).
  interface Item { n: string; src: Url; id: string; pre?: boolean }
  const lib = (L: Logos): LogoBib[] => (Array.isArray(L.tor) ? L.tor : (L.tor = []));
  const gal = $derived(seguir(c => {
    const propios = lib(c.L), actual = logoDelTorneo(vistaPartido(c.S), c.L).logo.id;
    const items: Item[] = (LOGOS_INCLUIDOS as Item[]).concat(propios);
    return { items, actual, propios: propios.length };
  }) ?? { items: [] as Item[], actual: '', propios: 0 });

  function usar(x: Item): void { if (gal.actual !== x.id) cambiar(S => { S.leagueLogoId = x.id; }); }
  const CAMPOS = [['subtitle', 'Franja bajo el marcador', ''], ['introTitle', 'Presentación – título', ''], ['introSub', 'Presentación – subtítulo (categoría)', ''],
    ['resultTitle', 'Título del resultado', ''], ['halfTitle', 'Título del entretiempo', ''], ['stadium', 'Estadio (aparece abajo en el entretiempo)', 'Ej: Estadio Municipal de Quillota']] as const;
</script>

<div class="fgrid">
  {#each CAMPOS as [ruta, etiqueta, ej] (ruta)}
    <div class="fld"><label>{etiqueta}</label><Campo {ruta} placeholder={ej || undefined} /></div>
  {/each}
</div>
<div class="sep"></div>
<div class="lghead"><span class="ol">Logo del torneo / asociación <small>(biblioteca de asociaciones y torneos)</small></span><span class="lgcnt" id="lgCnt">{gal.items.length ? `${gal.propios} propios` : ''}</span></div>
<div class="lggal" id="lgGal">
  {#each gal.items as x, i (x.id)}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="lg{x.id === gal.actual ? ' on' : ''}" data-lgi={i} title={x.n} onclick={() => usar(x)}>{#if x.id === LOGO_NINGUNO}<span class="lgno">🚫</span>{:else}<img alt="" src={srcLogo(x)}>{/if}{#if x.pre}<small>{x.n}</small>{/if}</div>
  {/each}
</div>
<div class="hint">Toca un logo para usarlo (borde verde = el que está en pantalla). «Sin asociación» deja el partido sin logo de torneo. Para sumar el logo de otra asociación o torneo, pídelo: se agrega al código del marcador.</div>
