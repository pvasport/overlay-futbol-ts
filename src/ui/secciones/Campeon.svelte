<!-- Sección "Campeón". Doble confirmación: el 1er toque solo "arma" el botón; hay que tocar de nuevo
     (después de medio segundo y antes de 4 s) para que salga al aire. Ocultarlo es inmediato. -->
<script lang="ts">
  import { estado, cambiar } from '../panel/contexto.svelte';
  import { equipo, LADOS } from '../panel/util';
  import Campo from '../componentes/Campo.svelte';
  const S = $derived(estado());
  let armado: { n: Lado; at: number } | null = $state(null);
  // si el campeón cambia por otro lado (p. ej. desde "Mostrar en pantalla"), se desarma
  const enPantalla = $derived(S?.show.champ ?? 0);
  $effect(() => { void enPantalla; armado = null; });

  function tocar(n: Lado): void {
    if (!S) return;
    if (S.show.champ === n) { armado = null; cambiar(S => { S.show.champ = 0; }); return; }
    const t = Date.now(), a = armado;
    if (a && a.n === n && t - a.at >= 500 && t - a.at <= 4000) { armado = null; cambiar(S => { S.show.champ = n; }); return; }
    if (a && a.n === n && t - a.at < 500) return;   // doble clic muy rápido: no cuenta como confirmación
    armado = { n, at: t };
    setTimeout(() => { if (armado && armado.at === t) armado = null; }, 4000);
  }
</script>

<div class="row">
  {#each LADOS as n (n)}
    {@const nombre = S ? equipo(S, n).name : ''}
    {@const arm = armado?.n === n}
    <button id="tCh{n}" class="grow {S?.show.champ === n ? 'on' : arm ? 'armed' : S ? 'off' : ''}" onclick={() => tocar(n)}>{!S ? (n === 1 ? '🏆 Campeón local' : '🏆 Campeón visita') : arm ? '⚠ ¿Mostrar campeón: ' + nombre + '? Toca otra vez' : '🏆 Campeón: ' + nombre}</button>
  {/each}
</div>
<div class="two">
  <div><label>Título de la cinta</label><Campo ruta="champTitle" placeholder="CAMPEÓN" /></div>
  <div><label>Franja inferior</label><Campo ruta="champSub" placeholder="SUB 17 · 2026" /></div>
</div>
<div class="hint">Muestra la cinta flameante con los colores del equipo campeón (según sus "Colores 3D" en Equipos), sus hinchas saltando con banderas, gritos de alegría, papel picado y fuegos artificiales. Vuelve a presionar el botón para ocultarlo.</div>
