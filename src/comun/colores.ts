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

const colValido = (v: unknown): string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toUpperCase() : '';
function colPrenda(p: unknown): Prenda3D {
  const x = (p && typeof p === 'object' ? p : {}) as Partial<Prenda3D>, a = Math.round(Number(x.a));
  return { c: colValido(x.c), c2: colValido(x.c2), g: x.g === true, a: Number.isFinite(a) ? (a % 360 + 360) % 360 : 0 };
}
/** Colores 3D guardados de un equipo, siempre válidos (color vacío = por omisión; sin degradado; ángulo 0 = vertical).
 *  Lo guardado antes de separar short y medias ({ c1 camiseta, c2 detalles, c3 short y medias, g, a }) se lee igual. */
function colores3dDe(L: Logos, nombre: string): Colores3D {
  let x: Record<string, unknown> = {};
  try { x = JSON.parse((L['c3d:' + claveEquipo(nombre)] as string) || '{}') || {}; } catch { /* dañado: por omisión */ }
  if (!x.cam && (x.c1 || x.c2 || x.c3 || x.g)) { const c3 = x.c3; x = { cam: { c: x.c1, g: x.g, a: x.a }, det: x.c2, sho: { c: c3 }, med: { c: c3 } }; }
  return { cam: colPrenda(x.cam), det: colValido(x.det), sho: colPrenda(x.sho), med: colPrenda(x.med) };
}
/** Colores listos para dibujar. Camiseta y detalles que falten salen del logo; el short, de la camiseta oscurecida; las
 *  medias, del short; el segundo color de un degradado, de los detalles. */
function colores3dFinales(x: Colores3D, logo: readonly [string, string]): Colores3D {
  const det = x.det || logo[1] || '#FFFFFF', cam = x.cam.c || logo[0] || '#1E4FB8', sho = x.sho.c || colSombra(cam, .55);
  const p = (q: Prenda3D, c: string): Prenda3D => ({ c, c2: q.c2 || det, g: q.g, a: q.a });
  return { cam: p(x.cam, cam), det, sho: p(x.sho, sho), med: p(x.med, x.med.c || sho) };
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
  if (!p) { p = colLeerLogo(src).then(v => v || def, () => def); p.then(v => colLogoListo.set(src, v)); colDeLogos.set(src, p); }
  return p;
}
const colLogoListo = new Map<string, [string, string]>();
/** Colores de un equipo para Campeón, Penales, Formación, hinchas y tanda: los del jugador 3D (lo configurado en el
 *  equipo o, si falta, los de su escudo). c = principal, c2 = más oscuro, ac = detalle (siempre contrasta), fg = letra
 *  legible sobre c. listo = false mientras se leen los colores del escudo (se puede volver a pedir después). */
interface ColoresEquipo { c: string; c2: string; ac: string; fg: string; listo: boolean }
function paletaDe(L: Logos | null | undefined, nombre: string, logo: string): ColoresEquipo {
  const lg = logo ? colLogoListo.get(logo) : undefined; if (logo && !lg) coloresDelLogo(logo);
  const f = colores3dFinales(colores3dDe((L || {}) as Logos, nombre), lg || ['', '']), c = f.cam.c;
  let ac = f.det; if (Math.abs(colLuz(ac) - colLuz(c)) < 60) ac = colLuz(c) > 140 ? '#111111' : '#FFFFFF';
  return { c, c2: colSombra(c, .72), ac, fg: colLuz(c) > 150 ? '#0b1410' : '#ffffff', listo: !logo || !!lg };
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
