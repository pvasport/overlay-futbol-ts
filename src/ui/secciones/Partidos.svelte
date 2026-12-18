<!-- Pre-partido: una fila por partido (la primera, el DEFAULT, que no se borra). Cada fila es el contenedor de su
     partido: Ajustes (tipo de torneo, asociación, local y visita del catálogo, minutos, Extra Tiempo, Penales y lo que
     lleva: formaciones, holograma, campeonato) y sus Equipos, Formaciones, Holograma, Textos y Colores. Solo una fila
     abierta a la vez: la abierta es el partido que se edita (puede no ser el activo). Solo un partido activo: es el
     que usan el panel, OBS y las tandas. ＋ Crear partido y ⇕ (expandir/contraer) están en la barra de las pestañas.
     Modelo: partidos, datosDe, activarPartido, elegirEquipo… en src/comun/modelo.ts; crear/abrir en panel/partidos.ts. -->
<script lang="ts">
  import { estado, seguir, cambiar, panel } from '../panel/contexto.svelte';
  import { confirmar } from '../panel/confirmacion.svelte';
  import { conDeshacer } from '../panel/deshacer.svelte';
  import { partidoAbierto, abrirPartido, crearPartido } from '../panel/partidos';
  import BotonConfirmar from '../componentes/BotonConfirmar.svelte';
  import Seccion from '../componentes/Seccion.svelte';
  import FilaPlegable from '../componentes/FilaPlegable.svelte';
  import Equipos from './Equipos.svelte';
  import Formaciones from './Formaciones.svelte';
  import Holograma from './Holograma.svelte';
  import Textos from './Textos.svelte';
  import Lower from './Lower.svelte';
  import Colores from './Colores.svelte';
  import { LADOS } from '../panel/util';
  const S = $derived(estado());
  const libs = $derived(seguir(c => ({ tor: bibTorneos(c.L), aso: asociacionesEquipo(c.L), sin: equiposDe(c.L, ''), L: c.L })));
  const ARFA = LOGOS_INCLUIDOS[2].id;
  /** Asociaciones con sus equipos; la del torneo primero. */
  const grupos = (d: DatosPartido) => libs ? libs.tor.filter(x => x.id !== ARFA).sort((a, b) => +(b.id === d.leagueLogoId) - +(a.id === d.leagueLogoId))
    .map(a => ({ a, eq: equiposDe(libs.L, a.id) })).filter(g => g.eq.length) : [];
  const lado = (d: DatosPartido, n: Lado) => (n === 1 ? d.team1 : d.team2);
  const ligaSrc = (d: DatosPartido) => libs ? leagueLogo(d as Estado, libs.L) : '';
  const equipoSrc = (d: DatosPartido, n: Lado) => libs ? teamLogo(d as Estado, libs.L, n) : '';
  /** Lo que un partido puede no llevar (y el gráfico que se saca de pantalla al apagarlo en el partido activo). */
  const OPCIONALES = [['form', 'Formaciones', 'lineup'], ['holo', 'Holograma', 'holo'], ['camp', 'Campeonato', 'champ']] as const;

  /** Cambia algo de un partido (el activo está en el estado; los demás, en su copia). */
  function editar(id: string, f: (d: DatosPartido) => void, alTiro = true): void { cambiar(S => { const d = datosDe(S, id); if (d) f(d); }, alTiro); }
  function ajustes(id: string, f: (p: Partido, S: Estado) => void): void { cambiar(S => { const p = S.partidos.find(x => x.id === id); if (p) f(p, S); }); }

  async function activar(p: Partido): Promise<void> {
    const c = panel(); if (!c) return;
    if (c.bloqueado()) { c.toast('🔒 Partido en curso: quita el candado para cambiar de partido'); return; }
    if (c.S.clock.running && !await confirmar('El reloj está corriendo. ¿Cambiar de partido igual?\n\nEl partido actual guarda su marcador y su reloj tal como están.', { si: 'Cambiar' })) return;
    const tandaAire = !!(c.S.tanda?.on && c.TA && !TND_plan(c.TA, c.S, c.ahora()).ended);   // al aire va siempre la tanda del partido activo
    if (tandaAire && !await confirmar('La tanda de este partido está al aire. Al cambiar de partido se apaga.\n\n¿Cambiar de partido igual?', { si: 'Cambiar' })) return;
    const antes = c.S.colors;
    conDeshacer('Partido activo', () => cambiar(S => { if (!activarPartido(S, p.id)) return false; if (tandaAire && S.tanda) S.tanda.on = false; }));
    // los colores del partido llegan también a la tanda (como al elegir una paleta)
    const nuevos = c.S.colors;
    if (!Paletas.esActual(c.S, { n: '', ...antes })) { c.S.colors = antes; c.aplicarPaleta({ n: c.S.palette, ...nuevos }); }
  }
  /** Tipo de torneo: en uno de asociaciones el torneo es ARFA. */
  function tipo(id: string, v: string): void {
    cambiar(S => { const p = S.partidos.find(x => x.id === id), d = datosDe(S, id); if (!p || !d) return false; if (v === 'asoc') { p.tipo = 'asoc'; d.leagueLogoId = ARFA; } else { delete p.tipo; if (d.leagueLogoId === ARFA) d.leagueLogoId = ''; } });
  }
  function elegir(id: string, n: Lado, v: string): void {
    const x = libs && (libs.aso.concat(bibEquipos(libs.L))).find(y => y.id === v);
    editar(id, d => { if (x) elegirEquipo(lado(d, n), x); else lado(d, n).logoId = ''; });
  }
  /** Apagar formaciones / holograma / campeonato: si es el partido activo y ese gráfico está al aire, sale de pantalla. */
  function opcional(id: string, k: 'form' | 'holo' | 'camp', g: 'lineup' | 'holo' | 'champ', v: boolean): void {
    ajustes(id, (p, S) => { if (v) delete p[k]; else { p[k] = false; if (p.id === S.partidoActivo) S.show[g] = 0; } });
  }
  function borrar(p: Partido): void { cambiar(S => { if (p.id === S.partidoActivo || p.def) return false; S.partidos = S.partidos.filter(x => x.id !== p.id); }); }
  function minutosExtra(id: string, v: string): void { const m = Math.round(Number(v)); if (m >= 1 && m <= 30) ajustes(id, p => { p.etMin = m; }); }
</script>

{#snippet selEquipo(p: Partido, i: number, d: DatosPartido, n: Lado)}
  <select data-ptequipo="{i}|{n}" value={lado(d, n).logoId || ''} onchange={e => elegir(p.id, n, e.currentTarget.value)}>
    <option value="">✍ Escribir el nombre</option>
    {#if p.tipo === 'asoc'}
      {#each libs?.aso ?? [] as x (x.id)}<option value={x.id}>{x.n}</option>{/each}
    {:else}
      {#each grupos(d) as g (g.a.id)}<optgroup label={g.a.n}>{#each g.eq as x (x.id)}<option value={x.id}>{x.n}</option>{/each}</optgroup>{/each}
      {#if libs?.sin.length}<optgroup label="Sin asociación">{#each libs.sin as x (x.id)}<option value={x.id}>{x.n}</option>{/each}</optgroup>{/if}
    {/if}
  </select>
{/snippet}

{#snippet ajustesPartido(p: Partido, i: number, d: DatosPartido, activo: boolean)}
  <div class="ptgrid">
    <label class="fld">Tipo de torneo
      <select data-pttipo={i} value={p.tipo || 'eq'} onchange={e => tipo(p.id, e.currentTarget.value)}>
        <option value="eq">De equipos (de una asociación)</option>
        <option value="asoc">De asociaciones (organiza ARFA)</option>
      </select>
    </label>
    {#if p.tipo !== 'asoc'}<label class="fld">Asociación / torneo
      <select data-ptliga={i} value={d.leagueLogoId || ''} onchange={e => { const v = e.currentTarget.value; editar(p.id, d => { d.leagueLogoId = v; }); }}>
        <option value="">Por omisión ({LOGOS_INCLUIDOS[2].n})</option>
        {#each libs?.tor ?? [] as x (x.id)}<option value={x.id}>{x.n}</option>{/each}
      </select>
    </label>{/if}
    {#each LADOS as n (n)}
      <div class="fld ptequipo"><span>{n === 1 ? 'Local' : 'Visita'}</span>
        <div class="ptlogo"><img alt="" src={equipoSrc(d, n)}>
          <input data-ptnom="{i}|{n}" placeholder={n === 1 ? 'Equipo local' : 'Equipo visita'} value={lado(d, n).name}
            oninput={e => { const v = e.currentTarget.value; editar(p.id, d => { lado(d, n).name = v; }, false); }}></div>
        {@render selEquipo(p, i, d, n)}
      </div>
    {/each}
    <label class="fld">Minutos por tiempo
      <select data-ptmin={i} value={String(p.min)} onchange={e => { const v = Number(e.currentTarget.value); ajustes(p.id, p => { p.min = v; }); }}>
        {#each MINUTOS_TIEMPO as m (m)}<option value={String(m)}>{m} min (total {2 * m})</option>{/each}
      </select>
    </label>
    <div class="fld"><label class="chk"><input type="checkbox" data-ptet={i} checked={p.et} onchange={e => { const v = e.currentTarget.checked; ajustes(p.id, p => { p.et = v; }); }}> Extra Tiempo</label>
      {#if p.et}<div class="row ptet">
        {#each MINUTOS_EXTRA as m (m)}<button class="mini" class:on={p.etMin === m} data-ptetmin="{i}|{m}" onclick={() => ajustes(p.id, p => { p.etMin = m; })}>{m}</button>{/each}
        <input type="number" min="1" max="30" data-ptetman={i} title="Otra duración (minutos por tiempo)" value={MINUTOS_EXTRA.includes(p.etMin) ? '' : p.etMin} placeholder="otro" onchange={e => minutosExtra(p.id, e.currentTarget.value)}><small>min × 2</small>
      </div>{/if}
    </div>
    <div class="fld"><span>Este partido lleva</span>
      <label class="chk"><input type="checkbox" data-ptpen={i} checked={p.pen} onchange={e => { const v = e.currentTarget.checked; ajustes(p.id, p => { p.pen = v; }); }}> Penales</label>
      {#each OPCIONALES as [k, txt, g] (k)}<label class="chk"><input type="checkbox" data-ptopc="{i}|{k}" checked={p[k] !== false} onchange={e => opcional(p.id, k, g, e.currentTarget.checked)}> {txt}</label>{/each}
    </div>
  </div>
  <div class="row ptacc">
    <button class="mini" data-ptdup={i} onclick={() => crearPartido(p)}>Duplicar</button>
    {#if !activo && !p.def}<BotonConfirmar class="mini warn" data-ptdel={i} accion={() => borrar(p)}>Borrar</BotonConfirmar>{/if}
  </div>
{/snippet}

<section class="wide ptsec" data-sec="partidos">
  {#each S?.partidos ?? [] as p, i (p.id)}
    {@const d = datosDe(S!, p.id)!}
    {@const activo = p.id === S!.partidoActivo}
    {@const abierta = partidoAbierto() === p.id}
    <FilaPlegable {abierta} {activo} fila={{ 'data-partido': i }} cab={{ 'data-ptabrir': i }} alternar={() => abrirPartido(abierta ? '' : p.id)}>
      {#snippet cabecera()}<img class="ptliga" alt="" src={ligaSrc(d)}>
        <span class="ptnom">{#if p.def}<span class="ptdef">DEFAULT</span> {/if}{nombrePartido(d)}</span>
        {#if activo}<span class="ptbadge">● Activo</span>{:else}<button class="go" data-ptactivar={i} onclick={e => { e.stopPropagation(); activar(p); }}>Activar</button>{/if}{/snippet}
      <Seccion clave="ptajustes" titulo="Ajustes del partido" clase="wide">{@render ajustesPartido(p, i, d, activo)}</Seccion>
      <Seccion clave="equipos" titulo="Equipos" clase="wide"><Equipos /></Seccion>
      {#if p.form !== false}<Seccion clave="formaciones" titulo="Formaciones" clase="wide"><Formaciones /></Seccion>{/if}
      {#if p.holo !== false}<Seccion clave="holograma" titulo="Holograma (camino a la final)" clase="wide"><Holograma /></Seccion>{/if}
      <Seccion clave="textos" titulo="Textos" clase="wide"><Textos /></Seccion>
      <Seccion clave="lower" titulo="Lower (overlay inferior)" clase="wide"><Lower /></Seccion>
      <Seccion clave="colores" titulo="Colores" clase="wide"><Colores /></Seccion>
    </FilaPlegable>
  {/each}
  <div class="hint">Cada fila es un partido con todos sus ajustes; ábrela para editarlo (una a la vez). Solo un partido está activo: el que usan el panel, OBS y las tandas; al activar otro, el actual guarda todo como quedó. Al elegir un equipo se cargan solos su nombre, su abreviatura y su logo (Biblioteca → Logos). Si un partido no lleva formaciones, holograma o campeonato, sus botones no aparecen en "Durante el partido" y la tanda salta esos bloques. El partido DEFAULT no se puede borrar. Los minutos por tiempo solo marcan cuándo se congela el reloj y empieza el descuento.</div>
</section>
