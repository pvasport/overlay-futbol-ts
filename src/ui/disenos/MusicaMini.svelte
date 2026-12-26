<!-- Música en pequeño: tema, avance, reproducir/detener, "bajar para hablar" e himno.
     En teléfono/iPad (S1 + D2): los temas se eligen deslizando (uno a la vez, con su tanda, autor, estilo y duración;
     puntos agrupados por tanda). Deslizar no corta lo que suena: el botón pasa a "Reproducir esta". -->
<script lang="ts">
  import { estado } from '../panel/contexto.svelte';
  import { musicaReproducirDetener, musicaHablar, himno } from '../panel/acciones';
  import { ahoraVivo } from './vivo.svelte';
  import Deslizador from './Deslizador.svelte';
  const TEMAS = MUS_TRACKS.filter(x => !x.unaVez);   // (el himno tiene su botón)
  const TANDA = Object.fromEntries(MUS_PROFS.map(([k, n]) => [k, n]));
  const S = $derived(estado());
  const t = $derived(ahoraVivo());
  const P = $derived(S?.music ? musPosVista(S.music, t) : null);
  const sonando = $derived(!!(S?.music?.on && P && !P.ended));   // (detenida: P es la posición donde quedó)
  const nombreTema = $derived(S?.music ? musTrack(S.music.track).name : '—');
  const himnoSonando = $derived(sonando && S?.music?.track === MUS_HIMNO);
  const avance = $derived(P && P.t.dur ? Math.min(100, P.p / P.t.dur * 100) : 0);
  const actual = $derived(Math.max(0, TEMAS.findIndex(x => x.id === S?.music?.track)));
  let sel = $state(-1);                                       // tema elegido deslizando (-1: el que está puesto)
  const otro = $derived(sel >= 0 && sonando && TEMAS[sel].id !== S?.music?.track);
  $effect(() => { void actual; sel = -1; });                  // si el tema cambia (tanda, otro equipo), el cuadro lo sigue
</script>

<div class="dz-musica">
  <div class="dz-mn"><b>{sonando ? '🔊' : '🔈'} {nombreTema}</b>{#if P}<span>{fmtClock(P.p * 1000)} / {fmtClock(P.t.dur * 1000)}</span>{/if}</div>
  <div class="dz-mus-sel">
    <Deslizador n={TEMAS.length} valor={actual} etiqueta="Tema de música" alParar={(i) => { sel = i; }}>
      {#snippet item(i)}{@const x = TEMAS[i]}<span class="dz-tema" class:on={x.id === S?.music?.track} data-tm={x.id}><em>{TANDA[x.prof]}</em><b>{x.name}</b><small>{x.by} · {x.desc} · {musFmt(x.dur)}</small></span>{/snippet}
      {#snippet puntos(v)}<div class="dz-puntos">{#each TEMAS as x, i (x.id)}{#if i && x.prof !== TEMAS[i - 1].prof}<i></i>{/if}<span class:on={i === v}></span>{/each}</div>{/snippet}
    </Deslizador>
  </div>
  <div class="dz-barra" class:pausa={!sonando} role="progressbar" aria-label="Avance del tema" aria-valuenow={Math.round(avance)} aria-valuemin={0} aria-valuemax={100}><i style:width="{avance}%"></i></div>
  <div class="dz-mb">
    <button class={sonando && !otro ? 'warn' : 'go'} data-dz="musica" onclick={() => musicaReproducirDetener(sel >= 0 && (otro || !sonando) ? TEMAS[sel].id : undefined)}>{sonando && !otro ? '■ Detener' : otro ? '▶\uFE0E Reproducir esta' : '▶\uFE0E Reproducir'}</button>
    <button class="dz-hablar" class:on={!!S?.music?.duck} data-dz="hablar" onclick={musicaHablar}>🎙 Hablar</button>
    <button class="dz-himno" class:on={himnoSonando} data-dz="himno" title="Himno del Campeonato Nacional: suena una vez (el ambiente baja al 30 %)" onclick={himno}>{himnoSonando ? '■ Himno' : '🇨🇱 Himno'}</button>
  </div>
</div>
