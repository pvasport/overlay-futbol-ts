<!-- Sección "Formaciones": vista en pantalla, plantel (nómina), foto de jugador con la camiseta del equipo,
     once titular por esquema, suplentes y biblioteca de listas guardadas. -->
<script lang="ts">
  import { edicion as estado, seguir, cambiarEdicion as cambiar, panel, vistaPartido } from '../panel/contexto.svelte';
  import { equipo, LADOS, XIK, CTK, capital, sinMoverPagina } from '../panel/util';
  import FotoJugador from './FotoJugador.svelte';
  import FotosJugadores from './FotosJugadores.svelte';
  import { seguirJugador, esCorreccion } from '../panel/fotos';
  /** Ajustes del estadio 3D (S.lu3d): clave, título y opciones "valor:texto". */
  const AJ3D = [
    'v|Cámara|clasica:Clásica|orbita:Órbita|vuelta:Vuelta al estadio|dron:Dron diagonal|cenital:Cenital|arco:Desde el arco|cesped:Desde el césped|lateral:Lateral|cespedLateral:Césped lateral',
    'i|Local (laterales)|:A la izquierda|1:A la derecha',
    'm|Final|:Quieto|1:En movimiento',
    'f|Fondo|atardecer:Atardecer|dia:Día|noche:Noche|camara:Tu cámara (liviano)',
    't|Tarjeta|escudo:Escudo|placa:Placa|circulo:Medalla',
    'c|Cortina|arco:Arco|diagonal:Diagonal|barras:Barras',
    'l|Logo de la cortina|pva:PVA Sport|equipo:El del equipo',
  ].map(x => x.split('|'));
  const S = $derived(estado());

  /** Jugadores del plantel (de la nómina pegada). */
  const plantel = (t: EquipoConfig) => { const r = parseRoster(t.roster); return r.starters.concat(r.subs); };
  function rosterText(lista: Jugador[]): string {
    return lista.map(p => (p.num ? p.num + ' ' : '') + p.name + (p.pos ? ' - ' + p.pos : '')).join('\n');
  }
  const numero = (v: string) => v.replace(/[^0-9]/g, '').slice(0, 3);
  const mayus = (v: string) => v.toLocaleUpperCase('es-CL');

  // ---- 1 · plantel ----
  function escribirPlantel(n: Lado, v: string): void { cambiar(S => { equipo(S, n).roster = v; }, false); }
  function terminarPlantel(n: Lado, el: HTMLTextAreaElement): void {   // al terminar de escribir o pegar: todo a mayúscula
    const up = mayus(el.value); if (up === el.value) return;
    el.value = up; cambiar(S => { equipo(S, n).roster = up; });
  }
  /** Cambio en una fila del plantel (N°, nombre o posición). */
  function guardarJugador(n: Lado, i: number, fila: HTMLElement): void {
    const [a, b] = fila.querySelectorAll('input'), c = fila.querySelector('select')!;
    cambiar(S => {
      const t = equipo(S, n), lista = plantel(t), q = lista[i]; if (!q) return false;
      seguirJugador(t.name, q.name, b.value.trim() || q.name);
      q.num = numero(a.value); q.name = mayus(b.value.trim()) || q.name; q.pos = c.value;
      t.roster = rosterText(lista);
    }, false);
  }

  // ---- 2 · once titular y 3 · suplentes ----
  const TITULO: Record<ClaveXI, string> = { gk: 'Arquero', def: 'Defensas', mid: 'Mediocampistas', fwd: 'Delanteros' };
  const GRUPO: Record<string, string> = { ARQUERO: 'Arqueros', DEFENSA: 'Defensas', MEDIOCAMPO: 'Mediocampistas', DELANTERO: 'Delanteros', '': 'Sin posición' };
  type Ubic = { k: ClaveXI; i: number } | { k: 'sub'; i: number };
  const slotKey = (u: Ubic) => (u.k === 'sub' ? 'sb' + u.i : u.k + u.i);
  /** El puesto en el estado real (para cambiarlo). */
  function puesto(S: Estado, n: Lado, u: Ubic): Puesto {
    const t = ensureXI(equipo(S, n));
    if (u.k === 'sub') return t.subs[u.i] || emptySlot();
    return t.xi[u.k][u.i];
  }
  /** Nombres ya usados en el once y los suplentes, salvo el de este puesto. */
  function usados(t: EquipoConfig, u: Ubic): Set<string> {
    const s = new Set<string>(), L4 = xiLines(t);
    XI_KEYS.forEach(k => L4[k].forEach((x, i) => { if (!(u.k === k && u.i === i) && x.name) s.add(x.name); }));
    t.subs.forEach((x, i) => { if (!(u.k === 'sub' && u.i === i) && x.name) s.add(x.name); });
    return s;
  }
  interface Opcion { v: string; txt: string }
  function opciones(t: EquipoConfig, x: Puesto, u: Ubic, pref: string) {
    const pl = plantel(t), uso = usados(t, u);
    const grupos = (pref ? [pref] : []).concat(POSITIONS.filter(g => g !== pref), ['']).map(g => ({
      label: GRUPO[g] + (g && g === pref ? ' (este puesto)' : ''),
      items: pl.map((p, i) => ({ p, i })).filter(({ p }) => (p.pos || '') === g && !uso.has(p.name))
        .map(({ p, i }) => ({ v: String(i), txt: (p.num ? p.num + ' · ' : '') + p.name + ' · ' + (g ? capital(g) : 'sin posición') }) as Opcion),
    })).filter(g => g.items.length);
    const k = pl.findIndex(p => p.name === x.name);
    return { vacio: pl.length ? '— Elegir jugador —' : '(carga el plantel)', grupos, actual: x.name && k < 0 ? (x.num ? x.num + ' · ' : '') + x.name : null, valor: k >= 0 ? String(k) : x.name ? '__cur' : '' };
  }
  function elegir(n: Lado, u: Ubic, v: string): void {
    sinMoverPagina(`#${u.k === 'sub' ? 'sb' : 'xi'}${n} [data-slot="${slotKey(u)}"] select`, () => cambiar(S => {
      const p = plantel(equipo(S, n))[+v], y = puesto(S, n, u);
      if (p) { y.num = p.num; y.name = p.name; } else if (v === '') { y.num = ''; y.name = ''; }
    }));
  }
  function vaciar(n: Lado, u: Ubic): void {
    sinMoverPagina(null, () => cambiar(S => {
      const t = ensureXI(equipo(S, n));
      if (u.k === 'sub') t.subs.splice(u.i, 1); else t.xi[u.k][u.i] = emptySlot();
    }));
  }
  function ponerNumero(n: Lado, u: Ubic, el: HTMLInputElement): void {
    const v = numero(el.value); el.value = v;
    cambiar(S => { puesto(S, n, u).num = v; }, false);
  }
  function ponerNombre(n: Lado, u: Ubic, el: HTMLInputElement, fin: boolean): void {
    if (fin) el.value = mayus(el.value.trim());
    const v = el.value, de = el.dataset.de || '';
    cambiar(S => {
      const t = equipo(S, n); puesto(S, n, u).name = v; if (!fin) return;
      const lista = plantel(t), q = lista.find(p => p.name === de);   // nombre corregido (no otro jugador): también en el plantel, y su foto lo sigue
      if (esCorreccion(de, v) && !lista.some(p => p.name === v)) { if (q) { q.name = v; t.roster = rosterText(lista); } seguirJugador(t.name, de, v); }
      el.dataset.de = v;
    }, false);
  }

  /** Todos los que pueden llevar foto: el plantel y los escritos a mano en el once o la banca. */
  function conFoto(t: EquipoConfig): Jugador[] {
    const pl = plantel(t), X = xiLines(t); return pl.concat(XI_KEYS.flatMap(k => X[k] as Jugador[]).concat(t.subs).filter(x => x.name && !pl.some(p => p.name === x.name)));
  }

  // ---- biblioteca de listas: plantel, once y suplentes de cada equipo ----
  const nombresLib = $derived(seguir(c => Object.keys(c.LIB).filter(k => !k.startsWith(CTK) && !k.startsWith(XIK)).sort()) ?? []);
  let elegidaLib = $state<Record<number, string>>({});
  const listaElegida = (n: Lado) => { const nm = elegidaLib[n], t = S ? equipo(S, n).name : ''; return nombresLib.includes(nm) ? nm : nombresLib.includes(t) ? t : nombresLib[0] || ''; };
  let guardado = $state<Record<number, boolean>>({});
  function guardarLista(n: Lado): void {
    const c = panel(); if (!c) return;
    const t = equipo(vistaPartido(c.S), n);
    if (!(t.roster || '').trim()) { c.toast('Primero pega el plantel'); return; }
    ensureXI(t); c.LIB[t.name] = t.roster; c.LIB[XIK + t.name] = JSON.stringify({ formation: t.formation, xi: t.xi, subs: t.subs });
    c.publicarListas();
    guardado[n] = true; setTimeout(() => (guardado[n] = false), 1500);
  }
  function cargarLista(n: Lado): void {
    const c = panel(); if (!c) return;
    const nm = listaElegida(n);
    if (!c.LIB[nm]) { c.toast('No hay listas guardadas todavía'); return; }
    cambiar(S => {
      const t = equipo(S, n); t.roster = c.LIB[nm] as string;
      try { const x = JSON.parse((c.LIB[XIK + nm] as string) || 'null'); if (x) { t.formation = x.formation; t.xi = x.xi; t.subs = x.subs; ensureXI(t); } } catch { /* lista antigua: solo el plantel */ }
    });
  }
</script>

{#snippet fila(n: Lado, t: EquipoConfig, x: Puesto, u: Ubic, pref: string)}
  {@const o = opciones(t, x, u, pref)}
  <div class="xr{x.name ? '' : ' empty'}" data-slot={slotKey(u)}>
    <select value={o.valor} onchange={e => elegir(n, u, e.currentTarget.value)}>
      <option value="">{o.vacio}</option>
      {#each o.grupos as g (g.label)}<optgroup label={g.label}>{#each g.items as it (it.v)}<option value={it.v}>{it.txt}</option>{/each}</optgroup>{/each}
      {#if o.actual}<option value="__cur">{o.actual}</option>{/if}
    </select><input class="num" type="text" inputmode="numeric" maxlength="3" placeholder="N°" value={x.num} oninput={e => ponerNumero(n, u, e.currentTarget)}><input class="nm" type="text" placeholder="Nombre" value={x.name} onfocus={e => { e.currentTarget.dataset.de = x.name; }} oninput={e => ponerNombre(n, u, e.currentTarget, false)} onchange={e => ponerNombre(n, u, e.currentTarget, true)}><button class="warn" style="padding:6px 10px" title="Vaciar" onclick={() => vaciar(n, u)}>✕</button>
  </div>
{/snippet}

<div class="optbar">
  <div class="opt"><span class="ol">Vista en pantalla</span><div class="seg">{#each [['list', '☰ Lista (N°, nombre, posición)'], ['pitch', '⚽ Cancha (line up)'], ['3d', '🏟 Estadio 3D']] as const as [k, txt] (k)}<button data-lumode={k} class={(S?.lineupMode || 'list') === k ? 'on' : ''} onclick={() => cambiar(S => { S.lineupMode = k; })}>{txt}</button>{/each}</div></div>
  {#if S?.lineupMode === '3d'}{#each AJ3D as [k, t, ...ops] (k)}<label class="fld">{t}<select data-l3={k} value={S.lu3d[k as keyof Ajustes3D]} onchange={e => { const v = e.currentTarget.value; cambiar(S => { S.lu3d = { ...S.lu3d, [k]: v }; }); }}>{#each ops as o (o)}<option value={o.split(':')[0]}>{o.split(':')[1]}</option>{/each}</select></label>{/each}{/if}
</div>
<div class="cats">
  <div class="cat head">{#each LADOS as n (n)}<div class="cc"><b id="fn{n}">{S ? equipo(S, n).name : ''}</b></div>{/each}</div>
  <div class="cat"><div class="cath">1 · Plantel (nómina)</div>
    {#each LADOS as n (n)}
      {@const t = S ? equipo(S, n) : null}
      {@const lista = t ? plantel(t) : []}
      <div class="cc"><span class="ctn" data-n={n}>{t?.name ?? ''}</span><textarea id="ro{n}" rows="8" placeholder={'1 Juan Pérez - Arquero\n2 Diego Soto - Defensa\n8 Luis Vera - Mediocampo\n10 Matías Rojas (C) - Delantero\n12 Pedro Díaz - Arquero'} value={t?.roster ?? ''} oninput={e => escribirPlantel(n, e.currentTarget.value)} onchange={e => terminarPlantel(n, e.currentTarget)}></textarea><span class="hint" id="rc{n}" style="margin:0">{t ? lista.length + ' jugadores en el plantel' : ''}</span>
        <div class="plist" id="plst{n}">
          {#if lista.length}
            <div class="ph">Plantel · N°, nombre y posición</div>
            {#each lista as p, i (i)}
              <div class="pr"><input class="num" type="text" inputmode="numeric" maxlength="3" placeholder="N°" value={p.num} oninput={e => { const a = e.currentTarget, v = numero(a.value); if (v !== a.value) a.value = v; guardarJugador(n, i, a.parentElement!); }}><input class="nm" type="text" value={p.name} onchange={e => { const b = e.currentTarget; guardarJugador(n, i, b.parentElement!); b.value = mayus(b.value.trim()); }}><select class="pos" value={p.pos || ''} onchange={e => guardarJugador(n, i, e.currentTarget.parentElement!)}><option value="">— Posición —</option>{#each POSITIONS as v (v)}<option value={v}>{capital(v)}</option>{/each}</select></div>
            {/each}
          {/if}
        </div>
      </div>
    {/each}
  </div>
  {#if S?.lineupMode === '3d'}<div class="cat"><div class="cath">Fotos para el estadio 3D <small>· al subir varias, 10.jpg va al número 10</small></div>
    {#each LADOS as n (n)}{@const t = equipo(S, n)}<div class="cc"><span class="ctn" data-n={n}>{t.name}</span><FotosJugadores {n} eq={t.name} lista={conFoto(t)} /></div>{/each}
  </div>
  {:else}
  <div class="cat"><div class="cath">Foto de jugador <small>· al costado de la formación, con la camiseta del equipo</small></div>
    {#each LADOS as n (n)}<div class="cc"><span class="ctn" data-n={n}>{S ? equipo(S, n).name : ''}</span><FotoJugador {n} /></div>{/each}
  </div>{/if}
  <div class="cat"><div class="cath">2 · Once titular <small>· 💾 Guardar / Cargar: plantel, once y suplentes del equipo</small></div>
    {#each LADOS as n (n)}
      {@const t = S ? ensureXI(equipo(S, n)) : null}
      <div class="cc"><span class="ctn" data-n={n}>{t?.name ?? ''}</span><div class="libr xilib" title="Guarda o carga el plantel, el once y los suplentes de este equipo"><button data-lsave={n} onclick={() => guardarLista(n)}>{guardado[n] ? '✔ Guardado' : '💾 Guardar'}</button><select data-llib={n} value={listaElegida(n)} onchange={e => (elegidaLib[n] = e.currentTarget.value)}>{#if nombresLib.length}{#each nombresLib as nm (nm)}<option value={nm}>{nm}</option>{/each}{:else}<option value="">(biblioteca vacía)</option>{/if}</select><button data-lload={n} onclick={() => cargarLista(n)}>Cargar</button></div><div class="seg sm"><span class="ol">Esquema</span>{#each ['4-3-3', '4-4-2'] as const as f (f)}<button data-form="{n},{f}" class={(t?.formation || '4-3-3') === f ? 'on' : ''} onclick={() => cambiar(S => setFormation(equipo(S, n), f))}>{f}</button>{/each}</div>
        <div class="xi" id="xi{n}">
          {#if t}
            {@const L4 = xiLines(t)}
            {#each XI_KEYS as k (k)}
              <div class="xh">{TITULO[k]} ({L4[k].length})</div>
              {#each L4[k] as x, i (k + i)}{@render fila(n, t, x, { k, i }, XI_POS[k])}{/each}
            {/each}
          {/if}
        </div>
      </div>
    {/each}
  </div>
  <div class="cat"><div class="cath">3 · Suplentes</div>
    {#each LADOS as n (n)}
      {@const t = S ? ensureXI(equipo(S, n)) : null}
      <div class="cc"><span class="ctn" data-n={n}>{t?.name ?? ''}</span><div class="xi" id="sb{n}">{#if t}{#each t.subs as x, i (i)}{@render fila(n, t, x, { k: 'sub', i }, '')}{/each}{/if}</div><button data-sbadd={n} class="addb" onclick={() => cambiar(S => { ensureXI(equipo(S, n)).subs.push(emptySlot()); })}>+ Agregar suplente</button></div>
    {/each}
  </div>
</div>
<div class="hint"><b>1 · Plantel:</b> pega la nómina, un jugador por línea con número, nombre y (opcional) posición, por ejemplo "10 Juan Pérez - Delantero" (sirve copiar desde WhatsApp o Excel). Esta lista es solo para cargar los datos: no decide quién juega. <b>2 · Once titular:</b> elige el esquema y llena cada puesto eligiendo al jugador del plantel; el número y el nombre se completan solos y los puedes corregir. La posición la da el puesto. <b>Foto de jugador:</b> por equipo (se guarda con su nombre y sirve en todos sus partidos) elige el diseño, un rostro o "al azar", y la camiseta: sus colores salen del logo (↺ vuelve a ellos si los cambias), el diseño, el escudo y el auspiciador (si no hay, queda vacío). La formación se corre al otro lado para no taparse. <b>3 · Suplentes:</b> agrégalos a mano desde el plantel. "Guardar" deja el plantel, el once y los suplentes en la biblioteca con el nombre del equipo para reutilizarlos en otro partido o dispositivo.</div>
