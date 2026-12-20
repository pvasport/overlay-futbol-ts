<!-- Recursos → Datos: valores con {llaves} que se usan en cualquier texto. -->
<script lang="ts">
  import { confirmar } from '../panel/confirmacion.svelte';
  import { estado, cambiar, panel, cadaSegundo, seguir } from '../panel/contexto.svelte';
  const S = $derived(estado());
  const datos = $derived.by(() => { cadaSegundo(); return seguir(c => { const d = BibliotecaRecursos.datos(c.S); return Object.keys(d).sort().map(k => ({ k, v: d[k], usos: BibliotecaRecursos.usosDeDato(k, c.S, c.TT) })); }) ?? []; });
  $effect(() => { if (!S) return; const e = document.getElementById('sum-bibdatos'); if (e) e.textContent = datos.length + ' datos'; });

  let clave = $state(''), valor = $state('');
  let campoClave: HTMLInputElement;
  function agregar(): void {
    const c = panel(); if (!c) return;
    if (!clave.trim()) { campoClave.focus(); c.toast('Escribe un nombre para el dato (ej. whatsapp)'); return; }
    cambiar((S, c) => {
      const r = BibliotecaRecursos.ponerDato(S, clave, valor);
      if (!r.ok) { c.toast(r.msg || 'No se pudo agregar'); return false; }
      clave = ''; valor = ''; c.toast(`Dato {${r.clave}} guardado`, true);
    });
  }
  function copiar(k: string): void { navigator.clipboard?.writeText('{' + k + '}').then(() => panel()?.toast(`{${k}} copiado`, true), () => {}); }
  async function borrar(k: string, usos: string[]): Promise<void> {
    if (usos.length && !await confirmar(`El dato {${k}} se usa en:\n· ${usos.join('\n· ')}\n\n¿Borrarlo igual? En esos textos quedará escrito {${k}}.`, { si: 'Borrar' })) return;
    cambiar(S => BibliotecaRecursos.quitarDato(S, k));
  }
</script>

<div class="hint" style="margin-top:0">Escribe un dato una sola vez y úsalo en cualquier texto poniéndolo entre llaves, por ejemplo <code>Contáctanos: {'{'}whatsapp{'}'}</code>. Si cambias el valor aquí, se actualiza solo en todos los bloques de la tanda y textos que lo usan. Al escribir <code>{'{'}</code> en un texto aparece la lista.</div>
<div id="bibDatos" class="bibdatos">
  {#each datos as d (d.k)}
    <div class="dt"><code>{'{'}{d.k}{'}'}</code><input data-bibv={d.k} value={d.v} maxlength="200" oninput={e => { const v = e.currentTarget.value; cambiar(S => { BibliotecaRecursos.ponerDato(S, d.k, v); }, false); }}><button class="mini" data-bibcopy={d.k} title="Copiar {'{'}{d.k}{'}'}" onclick={() => copiar(d.k)}>📋</button><button class="mini warn" data-bibdel={d.k} onclick={() => borrar(d.k, d.usos)}>✕</button>{#if d.usos.length}<small>Se usa en: {d.usos.join(' · ')}</small>{/if}</div>
  {:else}
    {#if S}<div class="hint">Aún no hay datos. Agrega por ejemplo <code>whatsapp</code>, <code>instagram</code> o <code>telefono</code>.</div>{/if}
  {/each}
</div>
<div class="row bibadd"><input id="bibK" placeholder="nombre (ej. whatsapp)" maxlength="24" bind:value={clave} bind:this={campoClave}><input id="bibV" placeholder="valor (ej. +56 9 1234 5678)" maxlength="200" class="grow" bind:value={valor}><button id="bibAdd" class="go" onclick={agregar}>＋ Agregar dato</button></div>
