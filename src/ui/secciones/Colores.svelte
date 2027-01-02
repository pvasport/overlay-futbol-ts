<!-- Sección "Colores": paletas (incluidas y propias), los tres colores a mano y "Restablecer todo".
     La lógica de las paletas está en src/comun/paletas.ts (clase Paletas). -->
<script lang="ts">
  import { edicion as estado, cambiarEdicion as cambiar, panel, partidoEditado } from '../panel/contexto.svelte';
  import BotonConfirmar from '../componentes/BotonConfirmar.svelte';
  import { directo } from '../panel/util';
  const S = $derived(estado());
  const paletas = $derived(S ? Paletas.todas(S).map(p => ({ p, actual: Paletas.esActual(S, p) })) : []);
  const actual = $derived(paletas.find(x => x.actual));

  // resumen en el título de la sección
  $effect(() => { if (!S) return; const e = document.getElementById('sum-colores'); if (e) e.textContent = actual ? 'Paleta: ' + actual.p.n : 'Colores personalizados'; });

  /** En el partido activo la paleta cambia también los colores de la tanda; en otro partido, solo los de ese partido. */
  function usar(p: Paleta, es: boolean): void {
    const c = panel(); if (es || !c) return;
    if (partidoEditado(c.S) === c.S.partidoActivo) c.aplicarPaleta(p); else cambiar(S => { Paletas.aplicar(S, null, p); });
  }
  function borrar(p: Paleta, e: MouseEvent): void { e.stopPropagation(); cambiar(S => Paletas.borrar(S, p.n)); }
  let nombre = $state('');
  let campoNombre: HTMLInputElement;
  function guardar(): void {
    cambiar((S, c) => {
      const r = Paletas.guardarActual(S, nombre);
      if (!r.ok) { if (!nombre.trim()) campoNombre.focus(); c.toast(r.msg); return false; }
      nombre = ''; c.toast('Paleta guardada: ' + r.n, true);
    });
  }
  const COLORES = [['main', 'Principal', 'fondos y franjas'], ['dark', 'Oscuro', 'reloj y franjas'], ['accent', 'Acento', 'marcador y títulos']] as const;
</script>

<div class="ol">Paletas</div>
<div class="palgrid" id="palGrid">
  {#each paletas as { p, actual: es }, i (p.n + (p.pre ? '' : '*'))}
    <button class="pal{es ? ' on' : ''}" data-pal={i} title="Usar la paleta {p.n}" onclick={() => usar(p, es)}><div class="sw"><i style:background={p.main}></i><i style:background={p.dark}></i><i style:background={p.accent}></i></div>{p.n}{#if !p.pre}<small>propia</small><!-- svelte-ignore a11y_click_events_have_key_events, a11y_interactive_supports_focus --><span class="x" data-paldel={i} role="button" title="Borrar paleta" onclick={e => borrar(p, e)}>✕</span>{/if}</button>
  {/each}
</div>
<div class="sep"></div>
<div class="colrow">
  {#each COLORES as [k, t, sub] (k)}
    <div class="cpk"><input type="color" data-c={k} value={S?.colors[k] ?? '#000000'} {@attach directo('input', e => { const v = (e.currentTarget as HTMLInputElement).value; cambiar(S => { S.colors[k] = v; }, false); })}><div><b>{t}</b><small>{sub}</small></div></div>
  {/each}
  <div class="palsave"><input type="text" id="palName" maxlength="24" placeholder="Nombre de la paleta" bind:value={nombre} bind:this={campoNombre}><button id="palSave" onclick={guardar}>💾 Guardar como paleta</button></div>
</div>
<div class="hint">La paleta cambia los colores de todo (marcador, presentación, resultado, entretiempo y tanda). Ajusta los tres colores y guárdalos como paleta propia.</div>
<div class="row" style="margin-top:14px"><BotonConfirmar class="warn grow" id="resetAll" accion={() => panel()?.reiniciarTodo()}>Restablecer todo a los valores iniciales</BotonConfirmar></div>
