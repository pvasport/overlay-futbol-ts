// Colores de cada equipo: leer un color escrito (#RRGGBB, #RGB, R,G,B o rgb(R,G,B)), sacar los dos colores
// principales de un logo y los colores del jugador 3D, guardados por el nombre del equipo en L['c3d:' + NOMBRE].
// Lo usan el panel (Pre-partido → Equipos y la camiseta de la Foto de jugador) y el overlay (jugador 3D).

/** Clave de un equipo para lo que se guarda por su nombre (camiseta, colores 3D): sirve en todos sus partidos. */
const claveEquipo = (n: string): string => (n || '').trim().toLocaleUpperCase('es-CL');
const colHex = (v: readonly number[]): string => '#' + v.map(x => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('').toUpperCase();
const colRgb = (c: string): number[] => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const colLuz = (c: string): number => { const [r, g, b] = colRgb(c); return .299 * r + .587 * g + .114 * b; };
/** El mismo color más oscuro (f < 1) o más claro (f > 1). */
const colSombra = (c: string, f: number): string => colHex(colRgb(c).map(x => x * f));

/** Color escrito por el usuario → '#RRGGBB' (mayúsculas), o '' si no es válido. */
function colorDeTexto(t: string): string {
  const s = (t || '').trim().toUpperCase();
  let m = /^#?([0-9A-F]{6})$/.exec(s);
  if (m) return '#' + m[1];
  m = /^#?([0-9A-F])([0-9A-F])([0-9A-F])$/.exec(s);
  if (m) return '#' + m[1] + m[1] + m[2] + m[2] + m[3] + m[3];
  m = /^(?:RGB\s*\(\s*)?(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*\)?$/.exec(s);
  if (m) { const v = [+m[1], +m[2], +m[3]]; if (v.every(x => x <= 255)) return colHex(v); }
  return '';
}

/** Colores 3D guardados de un equipo, siempre válidos (color vacío = del logo; sin degradado; ángulo 0 = vertical). */
function colores3dDe(L: Logos, nombre: string): Colores3D {
  let x: Partial<Colores3D> = {};
  try { x = JSON.parse((L['c3d:' + claveEquipo(nombre)] as string) || '{}') || {}; } catch { /* dañado: por omisión */ }
  const c = (v: unknown): string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toUpperCase() : '';
  const a = Math.round(Number(x.a));
  return { c1: c(x.c1), c2: c(x.c2), c3: c(x.c3), g: x.g === true, a: Number.isFinite(a) ? (a % 360 + 360) % 360 : 0 };
}
/** Colores listos para dibujar: camiseta y detalles que falten salen del logo; el short y las medias, de la camiseta oscurecida. */
function colores3dFinales(x: Colores3D, logo: readonly [string, string]): Colores3D {
  const c1 = x.c1 || logo[0] || '#1E4FB8';
  return { c1, c2: x.c2 || logo[1] || '#FFFFFF', c3: x.c3 || colSombra(c1, .55), g: x.g, a: x.a };
}

const colImagenes = new Map<string, Promise<HTMLImageElement>>();
/** Imagen cargada (una vez por dirección; si falla, se vuelve a intentar la próxima vez). */
function cargarImagen(src: string): Promise<HTMLImageElement> {
  let p = colImagenes.get(src);
  if (!p) {
    p = new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => mal(new Error('imagen')); i.src = src; });
    colImagenes.set(src, p); p.catch(() => colImagenes.delete(src));
  }
  return p;
}
const colDeLogos = new Map<string, Promise<[string, string]>>();
/** Dos colores del logo: el tono que más aparece (saturado) y el siguiente de otro tono; si no hay, blanco o negro
 *  (el que contraste). Se calcula una vez por logo. */
function coloresDelLogo(src: string): Promise<[string, string]> {
  const def: [string, string] = ['#1E4FB8', '#FFFFFF'];
  if (!src) return Promise.resolve(def);
  let p = colDeLogos.get(src);
  if (!p) { p = colLeerLogo(src).then(v => v || def, () => def); colDeLogos.set(src, p); }
  return p;
}
async function colLeerLogo(src: string): Promise<[string, string] | null> {
  const im = await cargarImagen(src);
  const cv = document.createElement('canvas'); cv.width = cv.height = 48;
  const g = cv.getContext('2d', { willReadFrequently: true }); if (!g) return null;
  g.drawImage(im, 0, 0, 48, 48);
  const d = g.getImageData(0, 0, 48, 48).data, cubos: number[][][] = Array.from({ length: 12 }, () => []);
  let n = 0;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], gg = d[i + 1], b = d[i + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
    if (d[i + 3] < 200 || !mx || (mx - mn) / mx < .35 || mx < 50) continue;
    const dl = mx - mn; let h = mx === r ? (gg - b) / dl : mx === gg ? 2 + (b - r) / dl : 4 + (r - gg) / dl; h = (h * 60 + 360) % 360;
    cubos[Math.floor(h / 30) % 12].push([r, gg, b]); n++;
  }
  const orden = cubos.map((c, k) => ({ k, c })).filter(x => x.c.length).sort((a, b) => b.c.length - a.c.length);
  if (!orden.length) return null;
  const mediana = (c: number[][]) => [0, 1, 2].map(j => c.map(p => p[j]).sort((a, b) => a - b)[c.length >> 1]);
  const c1 = colHex(mediana(orden[0].c));
  const otro = orden.slice(1).find(x => { const dk = Math.abs(x.k - orden[0].k); return Math.min(dk, 12 - dk) >= 2 && x.c.length > n * .08; });
  return [c1, otro ? colHex(mediana(otro.c)) : colLuz(c1) < 150 ? '#FFFFFF' : '#111111'];
}
