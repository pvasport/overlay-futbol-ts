// =====================================================================================
// Constantes: valores que nunca cambian mientras corre la aplicación.
// =====================================================================================

const STATE_VERSION = '20261230-03';   // debe coincidir con ?v= en control.html y overlay.html

// ---- Servidores MQTT ----
// Públicos (gratis, abiertos: cualquiera puede escuchar) y uno privado (EMQX Serverless, con usuario y clave).
// Se puede usar cualquiera de los dos grupos o ambos (RED): el panel lo elige en Sistema → Conexión con OBS
// y el link de OBS lo lleva (?red=). Cada mensaje sale por todos los servidores activos; se usa la primera copia.
// ?broker=URL / ?brokers=URL1,URL2 (pruebas) eligen servidores sueltos, SOLO entre los conocidos o uno local (OWASP A02);
// ?privado=ws://localhost:…/mqtt y ?publicos=ws://localhost:…/mqtt reemplazan a esos servidores por locales (pruebas).
// Al agregar un servidor: sumarlo aquí y en connect-src de la CSP (control.html y overlay.html).
type Red = 'publico' | 'privado' | 'ambos';
const LOCAL_MQTT = /^wss?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/mqtt$/;
const SERVIDORES_PUBLICOS: readonly string[] = (() => {
  const q = (new URLSearchParams(location.search).get('publicos') || '').split(',').filter(u => LOCAL_MQTT.test(u));
  return q.length ? q : ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
})();
const SERVIDOR_PRIVADO: string = (() => {
  const q = new URLSearchParams(location.search).get('privado') || '';
  return LOCAL_MQTT.test(q) ? q : 'wss://m800cf70.aka.us-east-1.emqxsl.com:8084/mqtt';
})();
const BROKERS_CONOCIDOS: readonly string[] = [...SERVIDORES_PUBLICOS, SERVIDOR_PRIVADO];
/** Qué servidores usa esta página: el link (?red=) manda; el panel, si no lo trae, usa lo elegido en este navegador. */
const RED: Red = (() => {
  const ok = (v: unknown): v is Red => v === 'publico' || v === 'privado' || v === 'ambos';
  const q = new URLSearchParams(location.search).get('red');
  if (ok(q)) return q;
  if (!/overlay\.html$/.test(location.pathname)) { const v = Almacen.leerTexto('red'); if (ok(v)) return v; }
  return 'publico';
})();
const BROKERS: readonly string[] = (() => {
  const q = new URLSearchParams(location.search);
  const pedidos = (q.get('brokers') || q.get('broker') || '').split(',').map(x => x.trim())
    .filter(u => BROKERS_CONOCIDOS.includes(u) || LOCAL_MQTT.test(u));
  if (pedidos.length) return pedidos;
  return RED === 'privado' ? [SERVIDOR_PRIVADO] : RED === 'ambos' ? [SERVIDOR_PRIVADO, ...SERVIDORES_PUBLICOS] : SERVIDORES_PUBLICOS;
})();
/** Usuario y clave del servidor privado: OBS usa OBS_LECTOR (o los que traiga un link antiguo después de #); el panel,
 *  los guardados en este navegador (Sistema → Conexión con OBS). */
/** Usuario de OBS en el servidor privado, fijo en el código para que el link de OBS sea corto (sin usuario ni clave).
 *  En EMQX solo puede leer el marcador y publicar el estado de OBS (/musicst y /ack): no puede cambiar nada. */
const OBS_LECTOR = { u: 'obs-overlay', p: 'WXWpNPqt8cJbFxn5p9gh' };
const CREDENCIALES_PRIVADO: { u: string; p: string } | null = (() => {
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get('u')) return { u: h.get('u')!, p: h.get('p') || '' };   // (links antiguos con usuario y clave)
  return /overlay\.html$/.test(location.pathname) ? OBS_LECTOR : Almacen.credencial('priv_panel');
})();
const BROKER_NAMES: readonly string[] = BROKERS.map(u => u === SERVIDOR_PRIVADO ? 'privado' : (() => { try { return new URL(u).hostname.replace(/^(broker|test)\./, '').replace(/\.(io|com|org)$/, ''); } catch (e) { return u; } })());
const TOPIC_BASE = 'overlayfutbol/v1/';

const ruta3 = (): RondaCamino[] => ['OCTAVOS', 'CUARTOS', 'SEMIFINAL'].map(round => ({ round, rival: '', gf: '', gc: '', pen: '' }));
// el once (xi) y los suplentes (subs) los completa ensureXI al crear el estado (igual que la versión original)
const equipoBase = (logo: 'team1' | 'team2', kit: string, name: string, abbr: string): Equipo => ({
  logo, kit, formation: '4-3-3', name, abbr, score: 0, yellow: 0, red: 0, goals: [], roster: '',
  holo: { path: ruta3(), scorers: [], staff: [] }
}) as Omit<Equipo, 'xi' | 'subs'> as Equipo;

const DEFAULT_STATE: Estado = {
  team1: equipoBase('team1', 'qui', 'ANFA QUILLOTA', 'QUI'),
  team2: equipoBase('team2', 'aflp', 'AFLP', 'AFLP'),
  subtitle: 'FINAL REGIONAL DE SELECCIONES · SUB 17',
  introTitle: 'FINAL REGIONAL DE SELECCIONES',
  introSub: 'SUB 17',
  resultTitle: 'RESULTADO FINAL',
  halfTitle: 'ENTRETIEMPO',
  stadium: '',
  champTitle: 'CAMPEÓN',          // banner de campeón
  champSub: 'SUB 17 · 2026',
  added: 0,
  period: '1T',
  partidos: [], partidoActivo: '',   // withDefaults crea el primero con los datos actuales
  colors: { main: '#0E4F22', dark: '#082812', accent: '#F9DF19' },
  palette: 'ARFA', palettes: [],   // paleta activa y paletas guardadas por el usuario ({ n, main, dark, accent })
  sys: { purge: 0 },               // orden "borrar archivos guardados en OBS" (marca de tiempo)
  clock: { running: false, startedAt: 0, baseMs: 0 },
  show: { bug: true, intro: false, result: false, half: false, pens: false, lineup: 0, holo: 0, champ: 0, lower: false, per: [], perAt: 0 },
  lower: { d: 1 },      // overlay inferior: diseño 1 y todo heredado
  gente: [], per: { d: 1, foto: true, red: true, nr: true, seg: 8 },   // personas de la transmisión y su overlay
  lite: false,          // modo liviano: sin efectos continuos en holograma y campeón
  lineupMode: 'list',   // 'list' = lista con posición · 'pitch' = cancha con esquema · '3d' = estadio 3D
  lu3d: { f: 'atardecer', t: 'escudo', c: 'arco', l: 'pva', v: 'clasica', m: '', i: '' },
  cort: { id: 0, lg: 0 },
  holoPos: 'left',      // deja espacio para una persona al costado
  holoStyle: 'glass',   // 'glass' = translúcido (OBS) · 'solid' = sólido (chroma key)
  holoRows: [{ k: 'path', on: true }, { k: 'scorers', on: true }, { k: 'staff', on: true }],
  holoPlayer: true,     // jugador 3D a un costado del holograma, con los colores del equipo
  goal: { team: 0, id: 0 },
  cardEv: { team: 0, type: '', id: 0 },
  subEv: { team: 0, o: { num: '', name: '' }, i: { num: '', name: '' }, id: 0 },
  bugSize: 'm',
  bugShape: 'classic',
  music: { on: false, track: 'ini1', mode: 'loop', seq: 0, at: 0, pos: 0, duck: false, vol: 0.8, np: true, auto: true, fade: 4, ptrack: { ini: 'ini1', ent: 'ent1', fin: 'fin1' }, byTanda: 0 },
  tanda: { on: false, mode: 'manual', cur: '', at: 0, run: 0, prof: 'ent' },
  fx: { id: '', seq: 0, at: 0, vol: 0.8 },
  amb: { id: '', vol: 0.8 },
  pensStyle: 'duel',
  pens: { t1: [], t2: [], slots: 5 },
  bib: { datos: {}, videos: [] },
  lock: { on: false }
};
/** Logos de omisión (vacío: los equipos y el torneo heredan de las bibliotecas; ver logoDeEquipo en modelo.ts). */
const DEFAULT_LOGOS: Logos = {};
/** Logos incluidos: están en ambas bibliotecas (equipos y asociaciones). Su id es el archivo (compatible con lo ya elegido). */
/** Versión de la biblioteca de logos de equipos (tema /logoseq). Las de antes de la separación se descartan. */
const VERSION_LOGOS_EQ = 2;
/** Copia en el navegador de la biblioteca de equipos (la clave anterior, pva2_logos_equipos, queda como respaldo). */
const BIB_EQ_LOCAL = 'logos_equipos2';   // (en este navegador: Almacen, prefijo pva2_)
/** Asociación vacía: el partido va sin logo de torneo. */
const LOGO_NINGUNO = 'aso/ninguna';
const LOGOS_INCLUIDOS: readonly LogoBib[] = [
  { id: 'logos/quillota.png', n: 'ANFA Quillota', src: 'logos/quillota.png', alias: ['quillota'], pre: true, ab: 'QUI' },
  { id: 'logos/aflp.png', n: 'Asoc. Los Placeres', src: 'logos/aflp.png', alias: ['aflp', 'los placeres', 'aflp los placeres'], pre: true, ab: 'AFLP' },
  { id: 'logos/arfa.png', n: 'ARFA V Región', src: 'logos/arfa.png', alias: ['arfa', 'arfa v region', 'arfa quinta region'], pre: true, solo: 'torneo' },
  { id: 'aso/forestal', n: 'Forestal', src: 'logos/asociaciones/forestal.webp', alias: ['affa', 'asoc forestal', 'asociacion forestal'], pre: true, ab: 'AFFA' },
  { id: LOGO_NINGUNO, n: 'Sin asociación', src: '', pre: true, solo: 'torneo' },   // torneo sin logo: el overlay no muestra ninguno
];
/** Lista global de clubes por asociación (inmutable: no se edita ni se borra desde la página). Logos en logos/equipos/<asociación>/.
 *  Para sumar una asociación: su logo en logos/asociaciones/, una línea en LOGOS_INCLUIDOS y sus clubes aquí. */
const EQUIPOS_INCLUIDOS: readonly LogoBib[] = ([
  ['forestal', 'aysen-unido', 'Aysén Unido', 'AYS'], ['forestal', 'el-esfuerzo', 'El Esfuerzo', 'ESF', ['el esfuerzo forestal']],
  ['forestal', 'huracan-sur', 'Huracán Sur', 'HUR'], ['forestal', 'juventud-cantera', 'Juventud Cantera', 'JCA', ['cantera']],
  ['forestal', 'las-palmeras', 'Las Palmeras', 'PAL', ['juventud las palmeras']], ['forestal', 'las-heras', 'Las Heras', 'HER', ['las heras forestal']],
  ['forestal', 'libertad', 'Libertad', 'LIB', ['cd libertad', 'libertad forestal']], ['forestal', 'manuel-rodriguez', 'Manuel Rodríguez', 'MRO'],
  ['forestal', 'olimpico', 'Olímpico', 'OLI', ['olimpico forestal', 'cd olimpico']], ['forestal', 'real-horizonte', 'Real Horizonte', 'REAL H', ['cd real horizonte', 'horizonte']], ['forestal', 'tranque-vergara', 'Tranque Vergara', 'TVE', ['cd tranque vergara']],
  ['forestal', 'valle-verde', 'Valle Verde', 'VVE', ['cd valle verde']],
] as [string, string, string, string, string[]?][]).map(([a, f, n, ab, alias]) => ({ id: `eq/${a}/${f}`, n, ab, a: 'aso/' + a, src: `logos/equipos/${a}/${f}.webp`, alias, pre: true }));

// ---- cuerpo técnico ----
const STAFF_ROLES = ['DIRECTOR TÉCNICO', 'AYUDANTE TÉCNICO', 'PREPARADOR FÍSICO', 'PREPARADOR DE ARQUEROS', 'KINESIÓLOGO', 'COORDINADOR', 'ASISTENTE TÉCNICO'] as const;
const STAFF_RX: readonly [string, RegExp][] = [   // se revisan en este orden (lo más específico primero), sobre texto en mayúscula y sin tildes
  ['PREPARADOR DE ARQUEROS', /PREPARADOR(?:A)? DE ARQUEROS|ENTRENADOR(?:A)? DE ARQUEROS|(^|[^A-Z])P\.?A\.?(?=[^A-Z]|$)/],
  ['PREPARADOR FÍSICO', /PREPARADOR(?:A)? FISIC[OA]|(^|[^A-Z])P\.?F\.?(?=[^A-Z]|$)/],
  ['ASISTENTE TÉCNICO', /ASISTENTE(?: TECNICO)?/],
  ['AYUDANTE TÉCNICO', /AYUDANTE(?: TECNICO)?|(^|[^A-Z])A\.?T\.?(?=[^A-Z]|$)/],
  ['DIRECTOR TÉCNICO', /DIRECTOR(?:A)? TECNIC[OA]|ENTRENADOR(?:A)?|(^|[^A-Z])D\.?T\.?(?=[^A-Z]|$)/],
  ['KINESIÓLOGO', /KINESIOLOG[OA]|(^|[^A-Z])KINE(?=[^A-Z]|$)/],
  ['COORDINADOR', /COORDINADOR(?:A)?/],
];

// ---- posiciones ----
const POSITIONS = ['ARQUERO', 'DEFENSA', 'MEDIOCAMPO', 'DELANTERO'] as const;
// Palabras que identifican una posición (texto en mayúscula y sin tildes) y palabras que solo la complementan.
const POS_WORDS: Record<string, string> = {
  ARQUERO: 'ARQUERO ARQUERA ARQUEROS PORTERO PORTERA GUARDAMETA GUARDAVALLAS GK ARQ POR',
  DEFENSA: 'DEFENSA DEFENSAS DEFENSOR DEFENSORA DEFENSORES DEF DF LATERAL LATERALES CENTRAL CENTRALES ZAGUERO ZAGUERA STOPPER LIBERO CARRILERO CARRILERA LD LI DFC',
  MEDIOCAMPO: 'MEDIOCAMPO MEDIOCAMPISTA MEDIOCAMPISTAS MEDIOCENTRO VOLANTE VOLANTES MEDIO MEDIOS MED MC MCD MCO MCI PIVOTE ENGANCHE INTERIOR',
  DELANTERO: 'DELANTERO DELANTERA DELANTEROS DEL DC PUNTA PUNTERO PUNTERA ATACANTE EXTREMO EXTREMA CENTRODELANTERO ARIETE'
};
const POS_QUAL = new Set('DE LA Y POR CENTRO CAMPO DERECHO DERECHA IZQUIERDO IZQUIERDA DER IZQ DCHO IZDO OFENSIVO OFENSIVA DEFENSIVO DEFENSIVA MIXTO MIXTA CREATIVO CREACION CONTENCION'.split(' '));
const POS_MAP: Record<string, string> = {}; Object.keys(POS_WORDS).forEach(p => POS_WORDS[p].split(' ').forEach(w => POS_MAP[w] = p));
// Palabras que también pueden ser parte de un nombre: solo cuentan como posición si hay un separador (" - ", ",", "(", tab).
const POS_WEAK = new Set('DEL DE POR DC LD LI DF MC MED PUNTA MEDIO CENTRAL INTERIOR LATERAL'.split(' '));

// ---- once titular ----
const FORMATIONS: Record<Esquema, readonly number[]> = { '4-3-3': [1, 4, 3, 3], '4-4-2': [1, 4, 4, 2] };   // arquero, defensas, medios, delanteros
const XI_KEYS = ['gk', 'def', 'mid', 'fwd'] as const;
type ClaveXI = typeof XI_KEYS[number];
const XI_POS: Record<ClaveXI, string> = { gk: 'ARQUERO', def: 'DEFENSA', mid: 'MEDIOCAMPO', fwd: 'DELANTERO' };
const XI_MAX: Record<ClaveXI, number> = { gk: 1, def: 4, mid: 4, fwd: 3 };

// ---- formación en estadio 3D: segundo en que entra cada línea (arquero, defensa, medios, delanteros) ----
const LU3D_LINEAS: readonly number[] = [3.05, 5.05, 7.05, 9.05];
/** Dónde se detiene con "Pausar" o "Siguiente línea": cada línea ya entró; la última, el equipo completo. */
const LU3D_PARADAS: readonly number[] = [4.5, 6.5, 8.5, 12.3];

// ---- holograma ----
const HOLO_ROWS: readonly [FilaHolo['k'], string][] = [['path', 'Rondas y rivales'], ['scorers', 'Goleadores'], ['staff', 'Cuerpo técnico']];
