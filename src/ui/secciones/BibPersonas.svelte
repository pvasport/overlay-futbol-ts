<!-- Biblioteca → Personas: quienes participan en la transmisión (nombre, rol, red social, foto) y el diseño de su
     overlay. "Presente" = entra en la rotación y tiene botón en Durante el partido → Mostrar en pantalla.
     La foto va reducida (WebP) en los logos de la sala (L['per:' + id]); el dibujo: src/overlay/vista-personas.ts. -->
<script lang="ts">
  import { confirmar } from '../panel/confirmacion.svelte';
  import { estado, cambiar, panel, seguir } from '../panel/contexto.svelte';
  import { reducirImagen } from '../panel/util';
  import { idNuevo } from '../panel/biblioteca';
  const S = $derived(estado());
  const x = $derived(S ? ajustesPersonas(S) : null);
  const foto = (id: string) => seguir(c => urlSegura(c.L['per:' + id])) || '';
  $effect(() => { if (!S) return; const e = document.getElementById('sum-bibper'); if (e) e.textContent = `${S.gente.length} personas · ${S.gente.filter(p => p.on).length} presentes`; });

  const ajustar = (k: keyof AjustesPersonas, v: number | boolean) => cambiar(S => { S.per = Object.assign(ajustesPersonas(S), { [k]: v }); });
  const editar = (id: string, f: (p: Persona) => void, alTiro = false) => cambiar(S => { const p = S.gente.find(p => p.id === id); if (!p) return false; f(p); }, alTiro);
  function agregar(): void {
    const c = panel(); if (!c) return;
    if (c.S.gente.length >= PER_MAX) { c.toast(`Máximo ${PER_MAX} personas`); return; }
    cambiar(S => { S.gente = [...S.gente, { id: idNuevo('pe'), n: '', r: PER_ROLES[0], on: true }]; });
    setTimeout(() => document.querySelector<HTMLInputElement>('#bibPer .pe:last-child [data-pen]')?.focus(), 50);
  }
  async function borrar(p: Persona): Promise<void> {
    if (!await confirmar(`¿Borrar a ${p.n || 'esta persona'} de la lista?`, { si: 'Borrar' })) return;
    const c = panel(); if (!c) return;
    cambiar(S => { S.gente = S.gente.filter(q => q.id !== p.id); S.show = Object.assign({}, S.show, { per: S.show.per.filter(i => i !== p.id) }); });
    if (c.L['per:' + p.id]) { delete c.L['per:' + p.id]; c.commitLogos(); }
  }
  async function subir(id: string, e: Event): Promise<void> {
    const inp = e.currentTarget as HTMLInputElement, f = inp.files?.[0]; inp.value = '';
    const c = panel(); if (!c || !f) return;
    try { c.L['per:' + id] = await reducirImagen(f, 200, 'webp'); c.commitLogos(); } catch { c.toast('No se pudo leer esa imagen'); }
  }
  function quitarFoto(id: string): void { const c = panel(); if (c) { delete c.L['per:' + id]; c.commitLogos(); } }
</script>

{#if S && x}
  <div class="ol">Diseño</div>
  <div class="lwdis" id="perDis">
    {#each PER_DISENOS as nom, i (i)}
      <button class="lwdi{x.d === i + 1 ? ' on' : ''}" data-perd={i + 1} title={nom} onclick={() => ajustar('d', i + 1)}><img src="img/personas/{i + 1}.webp" alt="" loading="lazy"><span>{i + 1} · {nom}</span></button>
    {/each}
  </div>
  <div class="row perop">
    {#each [['foto', 'Foto'], ['red', 'Red social'], ['nr', 'Nombre y rol']] as const as [k, t] (k)}
      <label class="chk"><input type="checkbox" data-perv={k} checked={x[k]} onchange={e => ajustar(k, e.currentTarget.checked)}> {t}</label>
    {/each}
    <label class="fld" style="margin-left:auto">En pantalla
      <select id="perSeg" value={x.seg} onchange={e => ajustar('seg', +e.currentTarget.value)}>
        <option value={0}>Fijo (hasta ocultarlo)</option>{#each [5, 8, 12] as s (s)}<option value={s}>{s} segundos</option>{/each}
      </select></label>
  </div>
  <datalist id="perRoles">{#each PER_ROLES as r (r)}<option value={r}></option>{/each}</datalist>
  <div id="bibPer" class="perlst">
    {#each S.gente as p (p.id)}
      {@const u = foto(p.id)}
      <div class="pe">
        <label class="pef" title="Subir foto">{#if u}<img src={u} alt="">{:else}<span>{iniciales(p.n) || '＋'}</span>{/if}<input type="file" accept="image/*" hidden data-pefoto={p.id} onchange={e => subir(p.id, e)}></label>
        <input type="text" data-pen={p.id} placeholder="Nombre" maxlength="40" value={p.n} oninput={e => { const v = e.currentTarget.value; editar(p.id, p => { p.n = v; }); }}>
        <input type="text" data-perr={p.id} placeholder="Rol" maxlength="30" list="perRoles" value={p.r} oninput={e => { const v = e.currentTarget.value; editar(p.id, p => { p.r = v; }); }}>
        <input type="text" data-pes={p.id} placeholder="@red social (opcional)" maxlength="40" value={p.red || ''} oninput={e => { const v = e.currentTarget.value; editar(p.id, p => { p.red = v; }); }}>
        <label class="chk"><input type="checkbox" data-peon={p.id} checked={!!p.on} onchange={e => { const v = e.currentTarget.checked; editar(p.id, p => { p.on = v; }, true); }}> Presente</label>
        {#if u}<button class="mini" data-pesinfoto={p.id} title="Quitar foto" onclick={() => quitarFoto(p.id)}>🖼✕</button>{/if}
        <button class="mini warn" data-pedel={p.id} onclick={() => borrar(p)}>✕</button>
      </div>
    {:else}
      <div class="hint">Aún no hay personas. Agrega a quienes narran, comentan o trabajan en la transmisión.</div>
    {/each}
  </div>
  <div class="row"><button id="perAdd" onclick={agregar}>＋ Agregar persona</button></div>
  <div class="hint">Las <b>presentes</b> tienen su botón en Durante el partido → Mostrar en pantalla, y <b>↻ Rotar presentes</b> las muestra una tras otra (de a dos en el diseño Dúo). Con segundos, cada una se oculta sola; en Fijo queda hasta ocultarla (la rotación cambia cada 8 s y deja a la última). Al mostrar una persona se oculta el Lower del partido, y al revés. Sin foto se ven sus iniciales. La foto se reduce a 200 px en WebP.</div>
{/if}
