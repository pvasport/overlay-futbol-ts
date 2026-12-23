<!-- Recursos → Mis equipos: los equipos que no son de ninguna asociación (ficticios, invitados…). Se crean, editan y borran
     aquí. Las asociaciones y sus clubes son una lista global en el código (LOGOS_INCLUIDOS, EQUIPOS_INCLUIDOS): no se ven
     aquí, solo se eligen al armar un partido. El nombre y la abreviatura de un equipo salen siempre de aquí (fijarEquipos):
     si los cambias, cambian en todos los partidos que lo usan. -->
<script lang="ts">
  import { confirmar } from '../panel/confirmacion.svelte';
  import { estado, panel, cadaSegundo, seguir, cambiar } from '../panel/contexto.svelte';
  import { reducirImagen } from '../panel/util';
  import { nombreArchivo, usoTxt } from '../panel/biblioteca';
  const MAX = 80;
  const S = $derived(estado());
  const lista = (L: Logos): LogoBib[] => { if (!Array.isArray(L.eq)) L.eq = []; return L.eq; };
  const vista = $derived.by(() => {
    cadaSegundo(); void S;
    return seguir(c => misEquipos(c.L).map(x => ({ x, uso: usoTxt(BibliotecaRecursos.usosDeLogo(srcLogo(x), c.S, c.L, c.TT)) }))) ?? [];
  });
  $effect(() => { const e = document.getElementById('sum-biblogos'); if (e) e.textContent = vista.length + (vista.length === 1 ? ' equipo' : ' equipos'); });

  /** Envía Mis equipos y deja al día el nombre de los partidos que los usan. */
  function publicar(c: ContextoPanel, aProposito?: boolean): void { c.commitLogosEq(aProposito); cambiar(S => { if (!fijarEquipos(S, c.L)) return false; }); }
  /** Nombre libre: ni de un club de la lista global ni de otro de Mis equipos. */
  function libre(c: ContextoPanel, n: string, propio = ''): boolean {
    const k = normNombre(n), g = EQUIPOS_INCLUIDOS.concat(asociacionesEquipo(c.L)).find(x => normNombre(x.n) === k);
    if (g) { c.toast(`"${g.n}" ya existe en la lista global: elígelo en el partido`); return false; }
    if (lista(c.L).some(y => y.id !== propio && normNombre(y.n) === k)) { c.toast(`Ya tienes un equipo "${n}"`); return false; }
    return true;
  }
  function editar(x: LogoBib, f: (y: LogoBib) => void): void { const c = panel(); if (!c) return; const y = lista(c.L).find(z => z.id === x.id); if (y) { f(y); publicar(c); } }
  function renombrar(x: LogoBib, e: Event): void {
    const inp = e.currentTarget as HTMLInputElement, v = inp.value.trim().slice(0, 40), c = panel();
    if (!c || !v || !libre(c, v, x.id)) { inp.value = x.n; return; }
    editar(x, y => { y.n = v; });
  }
  function abreviatura(x: LogoBib, v: string): void { editar(x, y => { const a = sinTildes(v.trim()).replace(/[^A-Z0-9]/g, '').slice(0, 12); if (a) y.ab = a; else delete y.ab; }); }
  function agregar(n: string): boolean {
    const c = panel(), nombre = n.trim().slice(0, 40); if (!c || !nombre || !libre(c, nombre)) return false;
    if (lista(c.L).length >= MAX) { c.toast(`Máximo ${MAX} equipos`); return false; }
    lista(c.L).push({ id: idLogoNuevo('eq'), n: nombre, src: '' }); publicar(c, false); return true;
  }
  async function reemplazar(x: LogoBib, e: Event): Promise<void> {
    const inp = e.currentTarget as HTMLInputElement, f = inp.files?.[0]; inp.value = ''; if (!f) return;
    const c = panel(); if (!c) return;
    try { const u = await reducirImagen(f, 300, 'webp'); editar(x, y => { y.src = u; }); c.toast(`Logo de "${x.n}" cambiado: se actualiza donde se usa`, true); }
    catch { c.toast('No se pudo leer esa imagen'); }
  }
  async function borrar(x: LogoBib): Promise<void> {
    const c = panel(); if (!c) return;
    const us = BibliotecaRecursos.usosDeLogo(srcLogo(x), c.S, c.L, c.TT);
    if (!await confirmar(`¿Borrar "${x.n}" de Mis equipos?${us.length ? `\n\nEstá en uso:\n· ${us.join('\n· ')}\n\nAhí queda con su nombre, pero sin logo.` : ''}`, { si: 'Borrar' })) return;
    const L = lista(c.L), i = L.findIndex(z => z.id === x.id); if (i < 0) return;
    L.splice(i, 1); publicar(c, true);
  }
  async function subir(e: Event): Promise<void> {
    const inp = e.currentTarget as HTMLInputElement, fs = [...(inp.files || [])]; inp.value = '';
    const c = panel(); if (!c) return;
    if (lista(c.L).length + fs.length > MAX) { c.toast(`Máximo ${MAX} equipos`); return; }
    for (const f of fs) {
      try {
        const u = await reducirImagen(f, 300, 'webp'), n = nombreArchivo(f), ya = lista(c.L).find(y => normNombre(y.n) === normNombre(n));
        if (ya) ya.src = u; else if (libre(c, n)) lista(c.L).push({ id: idLogoNuevo('eq'), n, src: u }); else continue;
        publicar(c, false);
      } catch { c.toast('No se pudo leer esa imagen'); }
    }
  }
</script>

<div class="hint" style="margin-top:0">Equipos que <b>no son de ninguna asociación</b> (ficticios, invitados…). Los clubes de las asociaciones ya vienen incluidos y se eligen al armar el partido (Pre-Live). El nombre y la abreviatura de cada equipo salen de aquí: si los cambias, cambian en todos los partidos que lo usan.</div>
<div id="bibLogos">
  <div class="bibgrid">
    {#each vista as { x, uso }, i (x.id)}
      <div class="it{x.src ? '' : ' sinimg'}"><img src={srcLogo(x)} alt="">
        <input class="nm" data-bibname={i} value={x.n} maxlength="40" title="Nombre del equipo" onchange={e => renombrar(x, e)}>
        <div class="bibmeta"><input class="ab" data-bibab={i} value={x.ab || ''} maxlength="12" placeholder={abreviar(x.n)} title="Abreviatura (hasta 12)" onchange={e => abreviatura(x, e.currentTarget.value)}></div>
        <div class="us">{uso}</div>
        <div class="bt"><label class="mini filebtn" title="Cambiar el logo (se actualiza donde se usa)">🔄<input type="file" accept="image/*" hidden data-bibrep={i} onchange={e => reemplazar(x, e)}></label><button data-biblogodel={i} class="warn" onclick={() => borrar(x)}>✕</button></div>
      </div>
    {/each}
  </div>
  {#if !vista.length}<div class="hint" data-bibvacio>Aún no tienes equipos propios.</div>{/if}
  <input class="bibnuevo" data-bibnuevo="" maxlength="40" placeholder="＋ Crear equipo (nombre) y Enter" onkeydown={e => { if (e.key === 'Enter' && agregar(e.currentTarget.value)) e.currentTarget.value = ''; }}>
</div>
<div class="row"><label class="btn mini filebtn">⬆ Subir logos (el nombre del archivo es el del equipo)<input type="file" id="bibLogoUp" accept="image/*" multiple hidden onchange={subir}></label></div>
