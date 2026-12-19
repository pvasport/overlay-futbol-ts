// Foto de jugador junto a la formación: pinta la camiseta del equipo sobre una de las 10 plantillas (img/jugadores)
// conservando sus pliegues y sombras, y arma la imagen final (fondo del diseño y bordes difuminados) que el overlay
// muestra tal cual (L['fj1'|'fj2'], diseño en L['fjd1'|'fjd2']). La camiseta se configura por equipo, por su nombre:
// L['cam:' + NOMBRE] (JSON) y su auspiciador L['aus:' + NOMBRE] (imagen); así sirve en todos sus partidos.
// Plantilla: N.webp (persona sin fondo) + Nm.webp (rojo = cuerpo de la camiseta, verde = cuello y puños).

/** Por plantilla: punta del cuello en V (x, y) y gris de referencia de la tela (para sacar la luz y las sombras). */
const PLANT: readonly (readonly [number, number, number])[] = [[300, 373, 202], [322, 368, 205], [300, 376, 201], [312, 384, 204], [313, 394, 205],
  [322, 374, 190], [310, 394, 197], [318, 374, 201], [306, 352, 198], [308, 399, 205]];
export const ROSTROS = PLANT.length;
export const FJ_DISENOS: readonly (readonly [number, string])[] = [[0, 'Sin foto'], [1, '1 · Lateral'], [2, '2 · Al otro lado'], [4, '4 · Cancha + halo'], [6, '6 · Panel de color']];
export const FJ_PATRONES: readonly (readonly [string, string])[] = [['liso', 'Liso'], ['lineas', 'Líneas finas'], ['franjas', 'Franjas'], ['mitades', 'Mitades'], ['banda', 'Banda']];

export const claveEq = (n: string): string => (n || '').trim().toLocaleUpperCase('es-CL');
const HEX = /^#[0-9a-f]{6}$/i;
/** Camiseta guardada de un equipo, siempre válida (sin guardar: sin foto, rostro al azar, colores del logo, lisa, con escudo). */
export function camDe(L: Logos, nombre: string): FotoEquipo {
  let x: Partial<FotoEquipo> = {};
  try { x = JSON.parse((L['cam:' + claveEq(nombre)] as string) || '{}') || {}; } catch { /* dañada: por omisión */ }
  return { d: FJ_DISENOS.some(([d]) => d === x.d) ? x.d as number : 0, r: Math.min(ROSTROS, Math.max(0, Math.round(+(x.r as number)) || 0)),
    c1: HEX.test(x.c1 || '') ? x.c1! : '', c2: HEX.test(x.c2 || '') ? x.c2! : '', pat: FJ_PATRONES.some(([p]) => p === x.pat) ? x.pat! : 'liso', esc: x.esc !== false,
    lg: ajusteDe(x.lg), au: ajusteDe(x.au) };
}
const entre = (v: unknown, a: number, b: number, def: number) => { const n = Math.round(+(v as number)); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : def; };
/** Ajuste de un logo, siempre válido (por omisión: en su lugar, 100 %, 15 % de transparencia, estampado). */
export const ajusteDe = (a?: Partial<AjusteLogo>): AjusteLogo =>
  ({ x: entre(a?.x, -150, 150, 0), y: entre(a?.y, -150, 150, 0), s: entre(a?.s, 50, 200, 100), o: entre(a?.o, 0, 70, 15), e: a?.e !== false });
/** Rostro de un partido: el elegido, o "al azar" fijo por partido y equipo (otro partido, otro rostro). */
export function rostroDe(cam: FotoEquipo, partido: string, nombre: string): number {
  if (cam.r) return cam.r;
  let h = 7; for (const ch of partido + '|' + claveEq(nombre)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % ROSTROS + 1;
}

const imagenes = new Map<string, Promise<HTMLImageElement>>();
function cargar(src: string): Promise<HTMLImageElement> {
  let p = imagenes.get(src);
  if (!p) {
    p = new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => mal(new Error('imagen')); i.src = src; });
    imagenes.set(src, p); p.catch(() => imagenes.delete(src));
  }
  return p;
}
const lienzo = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rgb = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const hex = (v: number[]) => '#' + v.map(x => Math.round(x).toString(16).padStart(2, '0')).join('').toUpperCase();
const luz = (c: string) => { const [r, g, b] = rgb(c); return .299 * r + .587 * g + .114 * b; };

/** Dos colores del logo: el tono que más aparece (saturado) y el siguiente de otro tono; si no hay, blanco o negro (el que contraste). */
export async function coloresLogo(src: string): Promise<[string, string]> {
  const def: [string, string] = ['#1E4FB8', '#FFFFFF'];
  if (!src) return def;
  try {
    const im = await cargar(src), cv = lienzo(48, 48), g = cv.getContext('2d', { willReadFrequently: true })!;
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
    if (!orden.length) return def;
    const mediana = (c: number[][]) => [0, 1, 2].map(j => c.map(p => p[j]).sort((a, b) => a - b)[c.length >> 1]);
    const c1 = hex(mediana(orden[0].c));
    const otro = orden.slice(1).find(x => { const dk = Math.abs(x.k - orden[0].k); return Math.min(dk, 12 - dk) >= 2 && x.c.length > n * .08; });
    return [c1, otro ? hex(mediana(otro.c)) : luz(c1) < 150 ? '#FFFFFF' : '#111111'];
  } catch { return def; }
}

export interface PedidoFoto { rostro: number; d: number; c1: string; c2: string; pat: string; escudo: string; aus: string; lg: AjusteLogo; au: AjusteLogo }

/** Escudo (pecho izquierdo del jugador) y auspiciador (centro del pecho), con su corrimiento, tamaño y transparencia.
 *  estampado = true dibuja los que van en la tela (toman pliegues y sombras); false, los sólidos (encima, sin sombras). */
function logos(g: CanvasRenderingContext2D, vx: number, vy: number, p: PedidoFoto, esp: boolean, escudo: HTMLImageElement | null, aus: HTMLImageElement | null, estampado: boolean): void {
  const dir = esp ? -1 : 1;
  ([[escudo, p.lg, 92, 48, 70, 70], [aus, p.au, 8, 112, 200, 64]] as const).forEach(([im, a, bx, by, mw, mh]) => {
    if (!im || a.e !== estampado) return;
    const s = Math.min(mw / im.width, mh / im.height) * a.s / 100, cw = im.width * s, ch = im.height * s;
    g.globalAlpha = 1 - a.o / 100;
    g.drawImage(im, vx + dir * (bx + a.x) - cw / 2, vy + by + a.y - ch / 2, cw, ch);
    g.globalAlpha = 1;
  });
}

/** Tela sin sombras: color, diseño, escudo y auspiciador (en el pecho), en las coordenadas de la plantilla ya volteada. */
function tela(w: number, h: number, vx: number, vy: number, p: PedidoFoto, esp: boolean, escudo: HTMLImageElement | null, aus: HTMLImageElement | null): HTMLCanvasElement {
  const cv = lienzo(w, h), g = cv.getContext('2d')!;
  g.fillStyle = p.c1; g.fillRect(0, 0, w, h); g.fillStyle = p.c2;
  if (p.pat === 'lineas') for (let x = vx % 46 - 46; x < w; x += 46) g.fillRect(x, 0, 4, h);
  else if (p.pat === 'franjas') for (let x = vx % 112 - 112 + 28; x < w; x += 112) g.fillRect(x, 0, 56, h);
  else if (p.pat === 'mitades') g.fillRect(esp ? 0 : vx, 0, esp ? vx : w - vx, h);
  else if (p.pat === 'banda') { g.save(); g.translate(vx, vy + 150); g.rotate((esp ? -1 : 1) * Math.PI / 5); g.fillRect(-w, -38, 2 * w, 76); g.restore(); }
  logos(g, vx, vy, p, esp, escudo, aus, true);
  return cv;
}

/** Imagen final (WebP) para el overlay: jugador con la camiseta del equipo, fondo del diseño y bordes difuminados. */
export async function armarFoto(p: PedidoFoto): Promise<string> {
  const k = Math.min(ROSTROS, Math.max(1, p.rostro)), [vx0, vy, ref] = PLANT[k - 1], esp = p.d === 2;
  const [per, mas, escudo, aus] = await Promise.all([cargar(`img/jugadores/${k}.webp`), cargar(`img/jugadores/${k}m.webp`),
    p.escudo ? cargar(p.escudo).catch(() => null) : null, p.aus ? cargar(p.aus).catch(() => null) : null]);
  const w = per.width, h = per.height, vx = esp ? w - vx0 : vx0;
  const leer = (im: HTMLImageElement) => {   // plantilla (volteada si va a la derecha) como píxeles
    const c = lienzo(w, h), g = c.getContext('2d', { willReadFrequently: true })!;
    if (esp) { g.translate(w, 0); g.scale(-1, 1); }
    g.drawImage(im, 0, 0, w, h); return g.getImageData(0, 0, w, h);
  };
  const P = leer(per), M = leer(mas).data, d = P.data;
  const T = tela(w, h, vx, vy, p, esp, p.escudo ? escudo : null, aus).getContext('2d')!.getImageData(0, 0, w, h).data;
  const sol = lienzo(w, h), gs = sol.getContext('2d', { willReadFrequently: true })!;   // logos sólidos: sin sombras
  logos(gs, vx, vy, p, esp, p.escudo ? escudo : null, aus, false);
  const SL = gs.getImageData(0, 0, w, h).data, [r2, g2, b2] = rgb(p.c2);
  for (let i = 0; i < d.length; i += 4) {   // la tela toma la luz y las sombras de la foto; los sólidos van encima (solo sobre la tela)
    const cu = M[i] / 255, ri = M[i + 1] / 255, m = Math.min(1, cu + ri); if (!m) continue;
    const s = Math.pow(Math.min(1.25, (d[i] + d[i + 1] + d[i + 2]) / 3 / ref), 1.15), q = cu / m, a = SL[i + 3] / 255 * cu;
    for (let j = 0; j < 3; j++) {
      const c = Math.min(255, (q * T[i + j] + (1 - q) * [r2, g2, b2][j]) * s) * (1 - a) + SL[i + j] * a;
      d[i + j] = d[i + j] * (1 - m) + c * m;
    }
  }
  const per2 = lienzo(w, h); per2.getContext('2d')!.putImageData(P, 0, 0);
  // fondo del diseño, jugador y bordes difuminados (abajo = cintura, y hacia afuera de la pantalla)
  const out = lienzo(w, h), g = out.getContext('2d')!, [r1, g1, b1] = rgb(p.c1), col = (a: number) => `rgba(${r1},${g1},${b1},${a})`;
  if (p.d === 6) {
    const pn = lienzo(w, h), q = pn.getContext('2d')!, gr = q.createLinearGradient(0, h * .15, 0, h), bo = q.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, col(0)); gr.addColorStop(.45, col(.85)); gr.addColorStop(1, col(.95)); q.fillStyle = gr; q.fillRect(0, 0, w, h);
    bo.addColorStop(.04, 'rgba(0,0,0,0)'); bo.addColorStop(.2, '#000'); bo.addColorStop(.8, '#000'); bo.addColorStop(.96, 'rgba(0,0,0,0)');
    q.globalCompositeOperation = 'destination-in'; q.fillStyle = bo; q.fillRect(0, 0, w, h); g.drawImage(pn, 0, 0);
  } else {
    const a = p.d === 4 ? .9 : .4, rg = g.createRadialGradient(w / 2, h * .48, 0, w / 2, h * .48, w * (p.d === 4 ? .5 : .55));
    rg.addColorStop(0, col(a)); rg.addColorStop(.6, col(a * .45)); rg.addColorStop(1, col(0));
    g.fillStyle = rg; g.fillRect(0, 0, w, h);
  }
  g.drawImage(per2, 0, 0);
  g.globalCompositeOperation = 'destination-in';
  const ab = g.createLinearGradient(0, h * .62, 0, h); ab.addColorStop(0, '#000'); ab.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = ab; g.fillRect(0, 0, w, h);
  const la = g.createLinearGradient(esp ? w : 0, 0, esp ? w * .72 : w * .28, 0); la.addColorStop(0, 'rgba(0,0,0,0)'); la.addColorStop(1, '#000');
  g.fillStyle = la; g.fillRect(0, 0, w, h);
  const u = out.toDataURL('image/webp', .86);
  return u.startsWith('data:image/webp') ? u : out.toDataURL('image/png');
}
