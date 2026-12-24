// Medidor de nivel estéreo como el mezclador de audio de OBS (dBFS de -60 a 0): zonas verde / amarilla / roja, el nivel
// sube al instante y baja ~24 dB/s, y una marca retiene el pico 1,5 s. Lo usan la Música (horizontal) y el
// mezclador del ambiente (vertical).
export const M_MIN = -60;
const COL = { bgG: '#267f26', bgY: '#7f7f26', bgR: '#7f2626', fgG: '#4cff4c', fgY: '#ffff4c', fgR: '#ff4c4c' };
const ZONAS: [number, number, string, string][] = [[M_MIN, -20, COL.bgG, COL.fgG], [-20, -9, COL.bgY, COL.fgY], [-9, 0, COL.bgR, COL.fgR]];
/** Texto y clase del pico (como el número de OBS sobre el medidor). */
export const textoDb = (d: number): { txt: string; cls: string } =>
  ({ txt: d > M_MIN ? d.toFixed(1) + ' dB' : '-inf dB', cls: d >= -0.5 ? 'clip' : d >= -9 ? 'r' : d >= -20 ? 'y' : '' });
/** Ganancia (0 a 1) → dB, como la muestra el fader de OBS. */
export const gananciaDb = (g: number): string => (g > 0.001 ? (20 * Math.log10(g)).toFixed(1) : '-inf') + ' dB';

export class Medidor {
  private lvl = [-Infinity, -Infinity]; private hold = [-Infinity, -Infinity]; private holdAt = [0, 0]; private last = performance.now();
  /** Avanza con los picos de ahora (dB, -Infinity = silencio) y dibuja. Devuelve el mayor pico retenido. */
  dibujar(cv: HTMLCanvasElement, picos: number[], vertical: boolean): number {
    const dpr = window.devicePixelRatio || 1, W = cv.offsetWidth, H = vertical ? cv.offsetHeight : 44;
    if (!W || !H) return -Infinity;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const g = cv.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const t = performance.now(), dt = Math.min(0.1, (t - this.last) / 1000); this.last = t;
    // posición de un nivel a lo largo de la barra (horizontal: de izquierda a derecha; vertical: de abajo hacia arriba)
    const L = vertical ? H - 8 : W, pos = (d: number) => Math.max(0, Math.min(1, (d - M_MIN) / -M_MIN)) * L;
    const barra = (k: number, a: number, b: number) => vertical ? g.fillRect(2 + k * 12, 4 + L - b, 10, b - a) : g.fillRect(a, 2 + k * 12, b - a, 9);
    for (let k = 0; k < 2; k++) {
      const pk = picos[k] ?? -Infinity;
      this.lvl[k] = pk >= this.lvl[k] ? pk : Math.max(pk, this.lvl[k] - 23.53 * dt);
      if (pk >= this.hold[k]) { this.hold[k] = pk; this.holdAt[k] = t; } else if (t - this.holdAt[k] > 1500) this.hold[k] = Math.max(pk, this.hold[k] - 20 * dt);
      const n = pos(this.lvl[k]);
      for (const [d0, d1, bg, fg] of ZONAS) {
        const a = pos(d0), b = pos(d1);
        g.fillStyle = bg; barra(k, a, b);
        if (n > a) { g.fillStyle = fg; barra(k, a, Math.min(n, b)); }
      }
      if (this.hold[k] > M_MIN) { const h = pos(this.hold[k]); g.fillStyle = this.hold[k] >= -9 ? COL.fgR : this.hold[k] >= -20 ? COL.fgY : COL.fgG; barra(k, Math.max(0, h - 2), h); }
    }
    // escala en dB: horizontal cada 5 (como la Música), vertical cada 6 (como la columna de OBS)
    g.fillStyle = '#8fa1ad'; g.font = '10px Poppins, Arial'; g.textBaseline = vertical ? 'middle' : 'top';
    for (let d = 0; d >= M_MIN; d -= vertical ? 6 : 5) {
      const p = pos(d), tx = String(d), w = g.measureText(tx).width;
      if (vertical) { const y = 4 + L - p; g.fillRect(26, Math.round(y), 4, 1); g.fillText(tx, 32, y); }
      else { g.fillRect(Math.round(p) - (d === 0 ? 1 : 0), 26, 1, 4); g.fillText(tx, Math.max(0, Math.min(W - w, p - w / 2)), 31); }
    }
    return Math.max(this.hold[0], this.hold[1]);
  }
}
