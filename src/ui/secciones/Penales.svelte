<!-- Sección "Penales": lanzamientos de cada equipo, diseño en pantalla y mostrar/ocultar. -->
<script lang="ts">
  import { estado, seguir, cambiar } from '../panel/contexto.svelte';
  import { equipo, LADOS } from '../panel/util';
  import BotonConfirmar from '../componentes/BotonConfirmar.svelte';
  const S = $derived(estado());
  const logo = (n: Lado) => seguir(c => teamLogo(c.S, c.L, n)) ?? undefined;
  const tiros = (S: Estado, n: Lado) => (n === 1 ? S.pens.t1 : S.pens.t2);
  const posiciones = $derived(S ? Math.max(S.pens.slots || 5, S.pens.t1.length, S.pens.t2.length) : 5);
  /** Si se completan las posiciones, se agrega una nueva. */
  const ajustar = (S: Estado) => { const P = S.pens; P.slots = Math.max(P.slots || 5, P.t1.length, P.t2.length); };

  function marcar(n: Lado, v: 'g' | 'm'): void { cambiar(S => { tiros(S, n).push(v); ajustar(S); }); }
  function deshacer(n: Lado): void { cambiar(S => { tiros(S, n).pop(); }); }
  /** Clic en un círculo: vacío → gol → falló → vacío. */
  function circulo(n: Lado, i: number): void {
    cambiar((S, c) => {
      const a = tiros(S, n);
      if (i > a.length) { c.toast('Marca primero los lanzamientos anteriores'); return false; }
      if (i === a.length) a.push('g');
      else if (a[i] === 'g') a[i] = 'm';
      else if (i === a.length - 1) a.pop();
      else a[i] = 'g';
      ajustar(S);
    });
  }
  const ESTILOS = [['duel', '⚔️ Central'], ['bar', '📺 Barra TV']] as const;
</script>

<div class="row pstyle"><span class="solopc">Diseño en pantalla:</span>{#each ESTILOS as [k, txt] (k)}<button data-pstyle={k} class={(S?.pensStyle === 'bar' ? 'bar' : 'duel') === k ? 'on' : ''} onclick={() => cambiar(S => { S.pensStyle = k; })}>{txt}</button>{/each}</div>
<div class="pens">
  {#each LADOS as n (n)}
    {@const a = S ? tiros(S, n) : []}
    <div class="prow"><img id="pl{n}" alt="" src={logo(n)}><b id="pn{n}" class="pname">{S ? equipo(S, n).name : ''}</b><div class="pdots" id="pdots{n}">{#each { length: posiciones } as _, i (i)}<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions --><i data-dot="{n},{i}" class={a[i] || ''} onclick={() => circulo(n, i)}>{a[i] === 'g' ? '✓' : a[i] === 'm' ? '✕' : ''}</i>{/each}</div><span class="pcnt" id="pcnt{n}">{a.filter(x => x === 'g').length}</span>
      <div class="pbtn"><button class="go" data-pen="{n},g" onclick={() => marcar(n, 'g')}>✓ Gol</button><button class="warn" data-pen="{n},m" onclick={() => marcar(n, 'm')}>✕ Falló</button><button data-undo={n} title="Deshacer el último lanzamiento" onclick={() => deshacer(n)}>↶</button></div></div>
  {/each}
</div>
<div class="row" style="margin-top:12px">
  <button id="penSlot" onclick={() => cambiar(S => { S.pens.slots = posiciones + 1; })}>+ Agregar posición</button>
  <BotonConfirmar id="penReset" class="warn" accion={() => cambiar(S => { S.pens = { t1: [], t2: [], slots: 5 }; })}>Reiniciar penales</BotonConfirmar>
  <button id="penShow" class="grow {S?.show.pens ? 'on' : ''}" onclick={() => cambiar(S => { S.show.pens = !S.show.pens; })}>Mostrar / ocultar penales</button>
</div>
<div class="hint">"✓ Gol" y "✕ Falló" marcan el siguiente lanzamiento. También puedes hacer clic en un círculo para cambiarlo (vacío → gol → falló → vacío). Si se completan las posiciones, se agrega una nueva automáticamente.</div>
