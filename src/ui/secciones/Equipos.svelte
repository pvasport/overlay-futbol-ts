<!-- Equipos del partido (dentro de "Partido y equipos"): un menú por lado con los clubes de la asociación, Mis equipos y
     "✍ Otro". Un equipo conocido trae su logo, nombre y abreviatura, fijos (no se escriben: salen de la lista global o de
     Recursos → Mis equipos). Solo "Otro" se escribe a mano, y se puede guardar en Mis equipos. Además, los colores de
     Campeón/Penales/Formación y del jugador 3D, e intercambiar local / visita. -->
<script lang="ts">
  import { edicion as estado, seguir, cambiarEdicion as cambiar, panel, vistaPartido } from '../panel/contexto.svelte';
  import { partidoAbierto } from '../panel/partidos';
  import Campo from '../componentes/Campo.svelte';
  import Colores3D from './Colores3D.svelte';
  const S = $derived(estado());
  const equipo = (n: Lado) => (S ? (n === 1 ? S.team1 : S.team2) : null);
  /** Opciones del menú: en un torneo de asociaciones, las asociaciones; si no, los clubes (la asociación del partido
   *  primero) y Mis equipos. Y el equipo conocido de cada lado. */
  const vista = $derived(seguir(c => {
    const V = vistaPartido(c.S), p = c.S.partidos.find(x => x.id === partidoAbierto()), asoc = p?.tipo === 'asoc';
    const grupos = asoc ? [{ id: 'aso', n: 'Asociaciones', eq: asociacionesEquipo(c.L) }]
      : bibTorneos(c.L).filter(a => a.solo !== 'torneo').sort((a, b) => +(b.id === V.leagueLogoId) - +(a.id === V.leagueLogoId))
        .map(a => ({ id: a.id, n: a.n, eq: equiposDe(c.L, a.id) })).filter(g => g.eq.length)
        .concat([{ id: 'mis', n: 'Mis equipos', eq: misEquipos(c.L) }]).filter(g => g.eq.length);
    return { grupos, logo: { 1: teamLogo(V, c.L, 1), 2: teamLogo(V, c.L, 2) }, conocido: { 1: equipoConocido(V.team1, c.L), 2: equipoConocido(V.team2, c.L) } };
  }));

  const KITS = [['qui', 'ANFA Quillota (azul y amarillo)'], ['aflp', 'Los Placeres (amarillo y verde)']] as const;
  function elegir(n: Lado, id: string): void {
    const c = panel(), x = c && candidatosEquipo(c.L).find(y => y.id === id);
    cambiar(S => { const t = n === 1 ? S.team1 : S.team2; if (x) elegirEquipo(t, x); else t.logoId = ''; });   // "Otro": se queda con su nombre, ahora editable
  }
  /** "Otro" → Mis equipos: queda guardado y desde ahora su nombre es fijo. Si ya existe con ese nombre, se elige ese. */
  function guardar(n: Lado): void {
    const c = panel(), t = equipo(n); if (!c || !t) return;
    const nombre = t.name.trim().slice(0, 40); if (!nombre) { c.toast('Escribe primero el nombre del equipo'); return; }
    let x = buscarLogoPorNombre(candidatosEquipo(c.L), nombre);
    if (!x) {
      if (!Array.isArray(c.L.eq)) c.L.eq = [];
      x = { id: idLogoNuevo('eq'), n: nombre, src: '' }; const ab = sinTildes(t.abbr || '').replace(/[^A-Z0-9]/g, '').slice(0, 12); if (ab) x.ab = ab;
      c.L.eq.push(x); c.commitLogosEq(false); c.toast(`"${nombre}" quedó en Recursos → Mis equipos (ahí le puedes subir su logo)`, true);
    }
    elegir(n, x.id);
  }
  function intercambiar(): void {
    if (document.activeElement && document.activeElement !== document.body) (document.activeElement as HTMLElement).blur();
    cambiar(S => {
      S.team1.logo = logoKey(S, 1); S.team2.logo = logoKey(S, 2);   // (formato antiguo) cada equipo se lleva su logo
      [S.team1, S.team2] = [S.team2, S.team1]; [S.pens.t1, S.pens.t2] = [S.pens.t2, S.pens.t1];   // el logoId viaja con su equipo
    });   // un solo mensaje: nombre y logo no pueden quedar desfasados
  }
</script>

{#snippet tarjeta(n: Lado)}
  {@const t = equipo(n)}
  {@const x = vista?.conocido[n]}
  <div class="eqcard">
    <div class="eqlogo"><img id="eqL{n}" alt="" src={vista?.logo[n]}><span>{n === 1 ? 'LOCAL' : 'VISITA'}</span></div>
    <div class="eqf">
      <div class="fld"><label>Equipo</label><select data-eqsel={n} value={x ? x.id : ''} onchange={e => elegir(n, e.currentTarget.value)}>
        <option value="">✍ Otro (escribir el nombre)</option>
        {#each vista?.grupos ?? [] as g (g.id)}<optgroup label={g.n}>{#each g.eq as y (y.id)}<option value={y.id}>{y.n}</option>{/each}</optgroup>{/each}
      </select></div>
      {#if x}
        <div class="fld eqfijo" data-eqfijo={n}><b data-eqnom={n}>{t?.name}</b><span class="eqab" data-eqab={n}>{t?.abbr}</span></div>
      {:else}
        <div class="fld"><label>Nombre</label><Campo ed ruta="team{n}.name" /></div>
        <div class="fld ab"><label>Abreviatura</label><Campo ed ruta="team{n}.abbr" maxlength="12" /></div>
        <button class="mini" data-eqguardar={n} onclick={() => guardar(n)} title="Guárdalo en Recursos → Mis equipos: la próxima vez lo eliges del menú">＋ Guardar en Mis equipos</button>
      {/if}
      <div class="fld"><label>Colores de Campeón, Penales y Formación</label><select data-kit={n} value={t?.kit || 'qui'} onchange={e => { const v = e.currentTarget.value; cambiar(S => { (n === 1 ? S.team1 : S.team2).kit = v; }); }}>{#each KITS as [v, txt] (v)}<option value={v}>{txt}</option>{/each}</select></div>
    </div>
    <Colores3D {n} />
  </div>
{/snippet}

<div class="eqgrid">
  {@render tarjeta(1)}
  <button id="swap" class="eqswap" title="Intercambiar local / visita" onclick={intercambiar}>⇄<span>Intercambiar</span></button>
  {@render tarjeta(2)}
</div>
