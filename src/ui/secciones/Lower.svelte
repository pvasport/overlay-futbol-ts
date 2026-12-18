<!-- Sección "Lower" de cada partido (Pre-partido): diseño del overlay inferior y sus datos. Cada campo hereda
     (campeonato y división de la Presentación, nombres de los equipos, color del escudo) hasta que se cambia
     solo para este partido; ↺ vuelve a heredar. El dibujo está en el overlay (src/overlay/vista-lower.ts). -->
<script lang="ts">
  import { edicion, cambiarEdicion, seguir, vistaPartido } from '../panel/contexto.svelte';
  const S = $derived(edicion());
  const x = $derived(S ? datosLower(S) : null);
  const propio = (k: keyof AjustesLower) => !!S && S.lower && k in S.lower;
  const poner = (k: keyof AjustesLower, v: string | number) => cambiarEdicion(S => { S.lower = Object.assign({ d: 1 }, S.lower, { [k]: v }); }, k === 'd');
  const heredar = (k: keyof AjustesLower) => cambiarEdicion(S => { if (S.lower) delete S.lower[k]; });
  const TEXTOS = [['camp', 'Campeonato', 'Título de la Presentación'], ['div', 'División', 'Subtítulo de la Presentación'],
    ['n1', 'Local', 'Nombre del equipo'], ['n2', 'Visita', 'Nombre del equipo'], ['pie', 'Pie (diseño 5)', 'Por omisión']] as const;
  // color automático: el dominante del escudo (se calcula una vez por imagen)
  let listo = $state(0);
  const auto = (n: 1 | 2) => { void listo; return seguir(c => colorEscudo(teamLogo(vistaPartido(c.S), c.L, n), () => listo++)) || (S ? (n === 1 ? S.colors.main : S.colors.dark) : '#000000'); };
</script>

{#if S && x}
  <div class="ol">Diseño</div>
  <div class="lwdis" id="lwDis">
    {#each LOWER_DISENOS as nom, i (i)}
      <button class="lwdi{x.d === i + 1 ? ' on' : ''}" data-lwd={i + 1} title={nom} onclick={() => poner('d', i + 1)}><img src="img/lower/{i + 1}.webp" alt="" loading="lazy"><span>{i + 1} · {nom}</span></button>
    {/each}
  </div>
  <div class="lwgrid">
    {#each TEXTOS as [k, t, de] (k)}
      <label class="fld"><span>{t} <small class="lwor{propio(k) ? ' on' : ''}">{propio(k) ? 'propio' : 'heredado · ' + de}</small></span>
        <span class="lwin"><input type="text" data-lw={k} value={x[k]} oninput={e => poner(k, e.currentTarget.value)}>{#if propio(k)}<button class="mini" data-lwr={k} title="Volver a heredar" onclick={() => heredar(k)}>↺</button>{/if}</span></label>
    {/each}
    {#each [1, 2] as const as n (n)}
      {@const k = n === 1 ? 'c1' : 'c2'}
      <label class="fld"><span>Color {n === 1 ? 'Local' : 'Visita'} (diseños 3 y 5) <small class="lwor{propio(k) ? ' on' : ''}">{propio(k) ? 'propio' : 'automático · del escudo'}</small></span>
        <span class="lwin"><input type="color" data-lw={k} value={x[k] || auto(n)} oninput={e => poner(k, e.currentTarget.value)}>{#if propio(k)}<button class="mini" data-lwr={k} title="Volver al color del escudo" onclick={() => heredar(k)}>↺</button>{/if}</span></label>
    {/each}
  </div>
  <div class="hint">Lo que no cambies se hereda de este partido: Presentación, Equipos y escudos. Los colores salen de la paleta del partido. Se muestra con el botón <b>Lower</b> de Durante el partido y se oculta solo mientras sale una tanda.</div>
{/if}
