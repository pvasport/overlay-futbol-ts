<!-- Diseño Consola (opción A): todo el partido en una pantalla, como una mesa de switcher de TV. -->
<script lang="ts">
  import { estado } from '../panel/contexto.svelte';
  import { pre, etiqueta } from '../panel/previsualizacion.svelte';
  import { gol, sumar, tarjeta, tarjetasCero, relojIniciarPausar, relojAjustar, relojReiniciar, fijarPeriodo, tomar, sacarTodo } from '../panel/acciones';
  import { equipo, LADOS } from '../panel/util';
  import { irA } from '../estado.svelte';
  import BotonConfirmar from '../componentes/BotonConfirmar.svelte';
  import TeclasAire from './TeclasAire.svelte';
  import TandaMini from './TandaMini.svelte';
  import MusicaMini from './MusicaMini.svelte';
  import EfectosMini from './EfectosMini.svelte';
  import SelectorAgregado from './SelectorAgregado.svelte';
  import { relojTexto } from './vivo.svelte';
  const S = $derived(estado());
  const reloj = $derived(relojTexto());
  const previo = $derived(S && pre.id ? etiqueta(S, pre.id) : '');
</script>

<div class="dz-consola" data-vivo="consola">
  <div class="dz-barra-sup">
    <span class="dz-chip previo" class:vacio={!previo}>PREVIO: {previo || '—'}</span>
    <button class="dz-mini" onclick={() => irA('sys', 'diseno')}>Cambiar diseño</button>
  </div>
  <div class="dz-cgrid">
    <div class="dz-panel">
      <div class="dz-tit">Teclas al aire</div>
      <TeclasAire clase="c3" />
      <div class="dz-fila">
        <button class="dz-tomar" disabled={!pre.id} data-dz="tomar" onclick={tomar}>TOMAR ▶</button>
        <BotonConfirmar class="dz-sacar" data-dz="sacar" accion={sacarTodo}>Sacar todo</BotonConfirmar>
      </div>
      <p class="dz-ayuda">Tocas una tecla y queda en <b>PREVIO</b> (amarillo, se ve en la VISTA PREVIA). <b>TOMAR</b> la manda al aire (verde). Lo que está al aire se saca con un toque. "Sacar todo" deja solo el marcador.</p>
    </div>
    <div class="dz-panel dz-centro">
      <div class="dz-equipos">
        <div class="dz-nom">{S ? equipo(S, 1).name : ''}</div>
        <div class="dz-reloj">{reloj}</div>
        <div class="dz-nom">{S ? equipo(S, 2).name : ''}</div>
      </div>
      <div class="dz-equipos">
        <div class="dz-goles" data-dz="g1">{S ? equipo(S, 1).score : 0}</div>
        <div class="dz-per">{S?.period || ''}{#if S && S.added > 0}<br>+{S.added}{/if}</div>
        <div class="dz-goles" data-dz="g2">{S ? equipo(S, 2).score : 0}</div>
      </div>
      <div class="dz-dos">
        {#each LADOS as n (n)}<button class="dz-gol" data-dz="gol{n}" onclick={() => gol(n)}>⚽ ¡GOL!</button>{/each}
      </div>
      <div class="dz-dos">
        {#each LADOS as n (n)}
          <div class="dz-fila">
            <button class="dz-sec" data-dz="menos{n}" onclick={() => sumar(n, -1)}>− gol</button>
            <button class="dz-sec dz-am" title="Tarjeta amarilla" onclick={() => tarjeta(n, 'yellow', 1)}>Amarilla {S ? equipo(S, n).yellow || 0 : 0}</button>
            <button class="dz-sec dz-ro" title="Tarjeta roja" onclick={() => tarjeta(n, 'red', 1)}>Roja {S ? equipo(S, n).red || 0 : 0}</button>
            <BotonConfirmar class="dz-sec" data-dz="tcero{n}" title="Amarillas y rojas de este equipo a cero (doble toque)" accion={() => tarjetasCero(n)}>✕ Tarjetas</BotonConfirmar>
          </div>
        {/each}
      </div>
      <div class="dz-fila dz-abajo">
        <button class="dz-reloj-b {S?.clock.running ? 'warn' : 'go'}" data-dz="reloj" onclick={relojIniciarPausar}>{S?.clock.running ? '❚❚ Pausar reloj' : '▶ Iniciar reloj'}</button>
        <button class="dz-sec" onclick={() => relojAjustar(60)}>+1 min</button>
        <button class="dz-sec" onclick={() => relojAjustar(-60)}>−1 min</button>
        <BotonConfirmar class="dz-sec" data-dz="relojcero" accion={relojReiniciar}>⟲ Reiniciar</BotonConfirmar>
      </div>
      <div class="dz-seg dz-per-c">{#each S ? periodosDe(S) : [] as [k, txt] (k)}<button class:on={S?.period === k} data-per-c={k} aria-pressed={S?.period === k} onclick={() => fijarPeriodo(k)}>{txt}</button>{/each}</div>
      <SelectorAgregado />
    </div>
    <div class="dz-lado">
      <div class="dz-panel"><div class="dz-tit">Tanda</div><TandaMini /></div>
      <div class="dz-panel"><div class="dz-tit">Música</div><MusicaMini /></div>
      <div class="dz-panel dz-efx-c"><div class="dz-tit">Efectos</div><EfectosMini /></div>
    </div>
  </div>
</div>
