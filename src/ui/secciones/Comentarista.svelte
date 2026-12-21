<!-- Pestaña Comentarista: la formación de cada equipo en su cancha (local a la izquierda, visita a la derecha) y su
     banca de suplentes, del partido al aire (Pre-Live → Formaciones). Cada jugador es un botón: cambio (⇄, con doble
     toque) y tarjetas (🟨; 🟥 con doble toque, lo saca de la cancha). Las acciones están en src/ui/panel/comentarista.ts. -->
<script lang="ts">
  import { estado } from '../panel/contexto.svelte';
  import { equipo, LADOS } from '../panel/util';
  import { sustituir, tarjetaJugador, enLugar, estadoDe, type Lugar } from '../panel/comentarista';
  const S = $derived(estado());

  /** Jugador elegido: abre su menú. */
  let sel = $state<{ n: Lado; u: Lugar } | null>(null);
  const selP = $derived(sel && S ? enLugar(equipo(S, sel.n), sel.u) : undefined);
  const es = (n: Lado, u: Lugar) => !!sel && sel.n === n && sel.u.k === u.k && sel.u.i === u.i;
  function elegir(n: Lado, u: Lugar): void { sel = es(n, u) ? null : { n, u }; arm = ''; }

  /** Confirmación con doble toque: el 1.er toque deja el botón esperando 4 s; el 2.º ejecuta. */
  let arm = $state('');
  let armT: ReturnType<typeof setTimeout> | undefined;
  function confirmar(clave: string, f: () => void): void {
    clearTimeout(armT);
    if (arm === clave) { arm = ''; sel = null; f(); return; }
    arm = clave; armT = setTimeout(() => (arm = ''), 4000);
  }

  /** Tarjeta al jugador elegido (se toma antes de cerrar el menú). La que expulsa (roja o 2.ª amarilla), con doble toque. */
  function tarjeta(n: Lado, tipo: 'yellow' | 'red', expulsa: boolean): void {
    if (!sel) return;
    const u: Lugar = sel.u.k === 'sub' ? { k: 'sub', i: sel.u.i } : { k: sel.u.k, i: sel.u.i };
    if (expulsa) { confirmar(tipo === 'red' ? 'r' : 'y2', () => tarjetaJugador(n, u, tipo)); return; }
    sel = null; tarjetaJugador(n, u, 'yellow');
  }

  /** Líneas del esquema, de arriba (delanteros) abajo (arquero), con su altura en la cancha (%). */
  const FILAS = [['fwd', 16], ['mid', 39], ['def', 63], ['gk', 85]] as const;
  const lineas = (t: Equipo) => FILAS.map(([k, y]) => ({ k, y, ps: t.xi[k].slice(0, (FORMATIONS[t.formation] || FORMATIONS['4-3-3'])[XI_KEYS.indexOf(k)]) }));
  const txt = (p: Puesto) => (p.num ? p.num + ' ' : '') + p.name;
  /** Nombre en dos líneas: la primera palabra arriba y el resto abajo (botón más angosto en la cancha). */
  const dos = (s: string) => { const i = s.indexOf(' '); return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + 1)]; };
  const POS: Record<string, string> = { ARQUERO: 'Arquero', DEFENSA: 'Defensa', MEDIOCAMPO: 'Mediocampo', DELANTERO: 'Delantero' };
  /** Posición de cada jugador según el plantel (Pre-Live → Formaciones), por su nombre. */
  const posiciones = (t: Equipo) => { const m = new Map<string, string>(), r = parseRoster(t.roster); for (const j of r.starters.concat(r.subs)) if (j.pos) m.set(j.name, POS[j.pos] || j.pos); return m; };
  /** Opciones de cambio del jugador elegido: si está en cancha, los suplentes que pueden entrar; si está en la banca, los de la cancha.
   *  Cada opción lleva la posición: la del plantel (suplentes) o la del puesto que ocupa en la cancha. */
  function cambios(t: Equipo, n: Lado, u: Lugar): { c: string; t: string; pos: string; f: () => void }[] {
    if (u.k === 'sub') return lineas(t).flatMap(l => l.ps.map((p, i) => ({ p, c: 'c' + l.k + i, t: 'Sale ' + txt(p), pos: POS[XI_POS[l.k]], f: () => sustituir(n, { k: l.k, i }, u) }))).filter(o => o.p.name);
    const m = posiciones(t);
    return t.subs.map((p, i) => ({ p, c: 's' + i, t: 'Entra ' + txt(p), pos: m.get(p.name) || '', f: () => sustituir(n, u, { k: 'sub', i }) })).filter(o => o.p.name && !estadoDe(t, o.p).r);
  }
</script>

{#if S}
  <div class="cmt">
    {#each LADOS as n (n)}
      {@const t = equipo(S, n)}
      <div class="cmeq" data-cmeq={n}>
        <div class="cmhd"><b>{t.name || (n === 1 ? 'Local' : 'Visita')}</b><small>{t.formation}</small></div>
        <div class="cmcancha">
          {#each lineas(t) as l (l.k)}
            {#each l.ps as p, i (i)}
              {@const e = estadoDe(t, p)}
              {@const nm = dos(p.name || '—')}
              <button class="cmj" class:gk={l.k === 'gk'} class:sel={es(n, { k: l.k, i })} disabled={!p.name} data-cmj="{n}-{l.k}{i}"
                style:left="{3 + 94 / (l.ps.length + 1) * (i + 1)}%" style:top="{l.y}%" onclick={() => elegir(n, { k: l.k, i })}>
                <b>{p.num || '·'}</b><span class="n1">{nm[0]}</span>{#if nm[1]}<span class="n2">{nm[1]}</span>{/if}{#if e.y}<i class="cmy">{e.y > 1 ? e.y : ''}</i>{/if}
              </button>
            {/each}
          {/each}
        </div>
        <div class="cmbanca"><span class="ol">Banca de suplentes</span><div class="cmsub">
          {#each t.subs as p, i (i)}
            {#if p.name}
              {@const e = estadoDe(t, p)}
              <button class="cms" class:sel={es(n, { k: 'sub', i })} class:out={e.o} class:roja={e.r} disabled={!!e.r} data-cms="{n}-{i}"
                title={e.r ? 'Expulsado' : e.o ? 'Salió de la cancha' : ''} onclick={() => elegir(n, { k: 'sub', i })}>
                {#if e.o}▼ {/if}<b>{p.num}</b> {p.name}{#if e.y}<i class="cmy">{e.y > 1 ? e.y : ''}</i>{/if}{#if e.r}<i class="cmr"></i>{/if}
              </button>
            {/if}
          {:else}<small>Sin suplentes: agrégalos en Pre-Live → Formaciones.</small>{/each}
        </div></div>
        {#if sel && sel.n === n && selP && selP.name}
          {@const u = sel.u}
          {@const ya = (estadoDe(t, selP).y || 0) >= 1}
          <div class="cmmenu" data-cmmenu={n}>
            <div class="cmmt"><b>{txt(selP)}</b><button class="mini" title="Cerrar" onclick={() => (sel = null)}>✕</button></div>
            <span class="ol">⇄ Cambio (toca dos veces para confirmar)</span>
            {#each cambios(t, n, u) as o (o.c)}
              <button class="cmop" class:arm={arm === o.c} data-cmop="{n}-{o.c}" onclick={() => confirmar(o.c, o.f)}>{#if arm === o.c}¿Confirmar? Toca de nuevo{:else}⇄ {o.t}{#if o.pos}<small class="cmpos">{o.pos}</small>{/if}{/if}</button>
            {:else}<small>{u.k === 'sub' ? 'No hay jugadores en la cancha.' : 'No hay suplentes disponibles.'}</small>{/each}
            <div class="cmtar">
              <button class="cmop y" class:r={ya} class:arm={arm === 'y2'} data-cmy={n} onclick={() => tarjeta(n, 'yellow', ya)}>{ya ? (arm === 'y2' ? '🟨🟥 ¿Confirmar expulsión? Toca de nuevo' : '🟨🟥 2.ª amarilla: expulsión') : '🟨 Amarilla'}</button>
              <button class="cmop r" class:arm={arm === 'r'} data-cmr={n} onclick={() => tarjeta(n, 'red', true)}>{arm === 'r' ? '🟥 ¿Confirmar roja? Toca de nuevo' : '🟥 Roja'}</button>
            </div>
          </div>
        {/if}
      </div>
    {/each}
  </div>
  <div class="hint">Partido al aire. Toca un jugador para cambiarlo o mostrar una tarjeta: el cambio, la roja y la 2.ª amarilla se confirman con un segundo toque. Dos amarillas o una roja lo expulsan: pasa a la banca y ya no se puede elegir. El cambio muestra «SUSTITUCIÓN» 10 s en pantalla y las tarjetas, el aviso bajo el marcador con el jugador. ▼ = salió de la cancha (puede volver a entrar).</div>
{/if}
