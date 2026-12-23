// Dibujo de los hinchas y de sus banderas que flamean (los usa el banner de campeón).
// Todos los archivos del overlay comparten el mismo ámbito global (se cargan en orden en overlay.html).
/** Colores de los hinchas (los del equipo: paletaEquipo). */
interface KitHincha { base: string[]; trim: string; cross: boolean; chant: string }
/** Colores del equipo (paletaDe); cuando termina de leer los de su escudo, vuelve a dibujar. */
const PAL_ESPERA = new Set<string>();
function paletaEquipo(n: number): ColoresEquipo {
  const cr = teamLogo(S, L, n as Lado), p = paletaDe(L, eqS(n).name, cr);
  if (!p.listo && !PAL_ESPERA.has(cr)) { PAL_ESPERA.add(cr); coloresDelLogo(cr).then(() => { if (S) render(); }); }
  return p;
}
// Seis hinchas distintos (sexo, edad, rasgos): tres a la izquierda y tres a la derecha
/** Un hincha: rasgos y posición. */
interface Hincha { id: string; skin: string; hair: string; hairC: string; male: number; age: string; beard?: string; glasses?: number; earring?: number; paint?: number; prop: string; s: number; x: number; jump: number }
const FANS: Hincha[] = [
{ id: 'abuelo',  skin: '#E8B98F', hair: 'bald',  hairC: '#d9d9d9', male: 1, age: 'senior', beard: 'mustache', glasses: 1, prop: 'clap',  s: 1.0,  x: 20,  jump: 0 },
{ id: 'nina',    skin: '#8D5A3B', hair: 'pony',  hairC: '#1c1410', male: 0, age: 'kid',    paint: 1, prop: 'wave',  s: .74, x: 235, jump: 1 },
{ id: 'joven',   skin: '#C68A5E', hair: 'cap',   hairC: '#2a1a10', male: 1, age: 'adult',  beard: 'stubble', prop: 'flag', s: 1.04, x: 395, jump: 0 },
{ id: 'senora',  skin: '#F1C7A3', hair: 'bun',   hairC: '#9aa0a6', male: 0, age: 'senior', glasses: 1, earring: 1, prop: 'scarf', s: .97, x: 20,  jump: 0 },
{ id: 'chica',   skin: '#B9784F', hair: 'curly', hairC: '#3a2216', male: 0, age: 'teen',   earring: 1, paint: 1, prop: 'pump', s: .9, x: 255, jump: 1 },
{ id: 'papa',    skin: '#6E4129', hair: 'short', hairC: '#0f0b08', male: 1, age: 'adult',  beard: 'full', prop: 'wave', s: 1.06, x: 420, jump: 0 }
];
const fanShade = (c: string, f: number): string => { const n = parseInt(c.slice(1), 16); const ch = (s: number) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * f))); return '#' + [16, 8, 0].map(s => ch(s).toString(16).padStart(2, '0')).join(''); };
let fanUid = 0;
function fanSVG(f: Hincha, k: KitHincha, crest: string) {
const u = 'f' + (++fanUid), sk = f.skin, skD = fanShade(sk, .82), hc = f.hairC;
// brazos: hombros en (92,318) y (238,318); manos según el gesto
const P = ({
  wave:  { L: [[70, 250], [62, 165]], R: [[262, 250], [270, 165]], cl: ['waveL', 'waveR'] },
  clap:  { L: [[96, 238], [150, 182]], R: [[234, 238], [180, 182]], cl: ['clapL', 'clapR'] },
  flag:  { L: [[80, 380], [96, 440]], R: [[268, 245], [262, 150]], cl: ['', ''] },
  pole:  { L: [[70, 250], [62, 165]], R: [[268, 245], [262, 150]], cl: ['waveL', ''] },
  cheer: { L: [[70, 250], [62, 165]], R: [[270, 248], [255, 150]], cl: ['waveL', 'pump'] },
  scarf: { L: [[60, 250], [70, 160]], R: [[270, 250], [260, 160]], cl: ['', ''] },
  hold:  { L: [[60, 250], [70, 160]], R: [[270, 250], [260, 160]], cl: ['', ''] },
  pump:  { L: [[78, 380], [100, 450]], R: [[270, 248], [255, 150]], cl: ['', 'pump'] }
} as Record<string, { L: number[][]; R: number[][]; cl: string[] }>)[f.prop];
const arm = (side: 'L' | 'R', pts: number[][], cl: string) => {
  const [sx, sy] = side === 'L' ? [92, 318] : [238, 318], [e, h] = pts;
  const mx = sx + (e[0] - sx) * .45, my = sy + (e[1] - sy) * .45;
  return `<g class="arm${side} ${cl}">
    <path d="M${sx} ${sy} L${e[0]} ${e[1]} L${h[0]} ${h[1]}" fill="none" stroke="${skD}" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M${sx} ${sy} L${e[0]} ${e[1]} L${h[0]} ${h[1]}" fill="none" stroke="${sk}" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M${sx} ${sy} L${mx} ${my}" stroke="url(#${u}s)" stroke-width="42" stroke-linecap="round"/>
    ${!k.cross ? `<path d="M${mx - (e[0] - sx) * .07} ${my - (e[1] - sy) * .07} L${mx} ${my}" stroke="${k.trim}" stroke-width="43" stroke-linecap="butt"/>` : ''}
    <circle cx="${h[0]}" cy="${h[1]}" r="17" fill="${sk}" stroke="${skD}" stroke-width="3"/>
    ${f.prop === 'flag' && side === 'R' ? `<rect x="${h[0] - 4}" y="${h[1] - 150}" width="8" height="190" rx="3" fill="#7a5a3a"/>
      <path class="flag" d="M${h[0] + 4} ${h[1] - 148} h120 v78 h-120 z" fill="${k.base[1]}" stroke="${k.trim}" stroke-width="10"/>
      <image href="${escHtml(crest)}" x="${h[0] + 40}" y="${h[1] - 140}" width="52" height="62"/>` : ''}
  </g>`;
};
const scarf = f.prop === 'scarf' ? `<g class="scarf"><rect x="58" y="138" width="214" height="34" rx="5" fill="${k.base[1]}"/>
    ${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${70 + i * 34}" y="138" width="17" height="34" fill="${k.trim}"/>`).join('')}
    <path d="M62 140 l-14 40 M72 140 l-8 44 M268 140 l14 40 M258 140 l8 44" stroke="${k.trim}" stroke-width="5"/></g>` : '';
// cara
const eyes = f.age === 'senior' && f.male
  ? `<path d="M140 238 q9 -9 18 0 M172 238 q9 -9 18 0" stroke="#2b1b12" stroke-width="5" fill="none" stroke-linecap="round"/>`
  : `<ellipse cx="148" cy="238" rx="6.5" ry="8" fill="#1d130d"/><ellipse cx="182" cy="238" rx="6.5" ry="8" fill="#1d130d"/>
     <circle cx="150" cy="235" r="2.3" fill="#fff"/><circle cx="184" cy="235" r="2.3" fill="#fff"/>
     ${!f.male ? '<path d="M138 231 l-6 -4 M141 228 l-4 -6 M192 231 l6 -4 M189 228 l4 -6" stroke="#1d130d" stroke-width="2.5" stroke-linecap="round"/>' : ''}`;
const brows = `<path d="M136 ${f.age === 'kid' ? 220 : 222} q12 -9 24 -2 M170 ${f.age === 'kid' ? 218 : 220} q12 -7 24 2" stroke="${f.age === 'senior' ? '#bdbdbd' : fanShade(hc, 1.1)}" stroke-width="${f.male ? 6 : 4}" fill="none" stroke-linecap="round"/>`;
const mouth = `<path d="M146 266 Q165 300 184 266 Z" fill="#5b1a1a"/><path d="M152 282 Q165 296 178 282 Q165 286 152 282" fill="#e0707a"/>
  <path d="M147 266 L183 266 L181 272 L149 272 Z" fill="#fff"/>${!f.male ? '<path d="M144 265 Q165 262 186 265" stroke="#b5485a" stroke-width="4" fill="none"/>' : ''}`;
const cheeks = `<circle cx="132" cy="258" r="9" fill="#e86b6b" opacity=".28"/><circle cx="198" cy="258" r="9" fill="#e86b6b" opacity=".28"/>`;
const paint = f.paint ? `<rect x="118" y="252" width="9" height="16" fill="${k.base[1]}" transform="rotate(-12 122 260)"/><rect x="128" y="250" width="9" height="16" fill="${k.trim}" transform="rotate(-12 132 258)"/>` : '';
const wrinkles = f.age === 'senior' ? `<path d="M145 205 q20 -5 40 0 M149 213 q16 -4 32 0" stroke="${skD}" stroke-width="2.5" fill="none"/><path d="M128 262 q-4 10 2 18 M202 262 q4 10 -2 18" stroke="${skD}" stroke-width="2.5" fill="none"/>` : '';
const glasses = f.glasses ? `<g fill="none" stroke="#3a3a3a" stroke-width="4"><circle cx="148" cy="238" r="15"/><circle cx="182" cy="238" r="15"/><path d="M163 237 h4 M133 236 l-12 -4 M197 236 l12 -4"/></g>` : '';
const beard = f.beard === 'mustache' ? `<path d="M142 262 Q165 248 188 262 Q176 258 165 262 Q154 258 142 262" fill="#d0d0d0"/>`
  : f.beard === 'full' ? `<path d="M112 240 Q114 300 165 318 Q216 300 218 240 Q208 280 190 266 Q165 258 140 266 Q122 280 112 240" fill="${hc}"/>`
  : f.beard === 'stubble' ? `<path d="M118 254 Q122 300 165 312 Q208 300 212 254 Q200 288 165 290 Q130 288 118 254" fill="${hc}" opacity=".28"/>` : '';
const ear = `<ellipse cx="109" cy="246" rx="11" ry="16" fill="${sk}" stroke="${skD}" stroke-width="2"/><ellipse cx="221" cy="246" rx="11" ry="16" fill="${sk}" stroke="${skD}" stroke-width="2"/>`;
const earring = f.earring ? `<circle cx="109" cy="266" r="5" fill="${k.trim}"/><circle cx="221" cy="266" r="5" fill="${k.trim}"/>` : '';
// pelo: atrás y adelante
const back = ({
  pony: `<path d="M210 205 Q262 215 252 290 Q246 320 232 336 Q238 290 214 252 Z" fill="${hc}"/>`,
  bun: `<circle cx="165" cy="168" r="26" fill="${hc}"/>`,
  curly: [[110, 220], [104, 260], [112, 298], [220, 220], [226, 260], [218, 298], [130, 190], [200, 190], [165, 180]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="26" fill="${hc}"/>`).join(''),
} as Record<string, string>)[f.hair] || '';
const front = ({
  bald: `<path d="M110 235 Q108 200 122 196 L126 236 Z M220 235 Q222 200 208 196 L204 236 Z" fill="${hc}"/>`,
  pony: `<path d="M107 240 Q104 178 165 176 Q228 178 223 240 Q214 206 186 198 Q150 212 116 222 Z" fill="${hc}"/>`,
  bun: `<path d="M107 242 Q104 182 165 180 Q226 182 223 242 Q216 206 165 202 Q114 206 107 242 Z" fill="${hc}"/>`,
  curly: `<path d="M107 236 Q106 180 165 176 Q224 180 223 236 Q206 200 184 206 Q172 196 160 206 Q140 196 124 210 Q112 218 107 236" fill="${hc}"/>`,
  short: `<path d="M108 236 Q104 178 165 174 Q228 178 222 236 Q218 208 200 200 Q170 210 128 200 Q112 210 108 236" fill="${hc}"/>`,
  cap: `<path d="M106 226 Q106 168 165 166 Q224 168 224 226 Z" fill="${k.base[1]}"/><path d="M106 222 Q165 212 244 226 Q250 234 236 236 Q170 226 106 232 Z" fill="${fanShade(k.base[1], .7)}"/>
        <rect x="${k.cross ? 150 : 150}" y="172" width="30" height="40" rx="4" fill="${k.trim}" opacity=".95"/><path d="M108 232 Q106 250 110 256 L118 234 Z M222 232 Q224 250 220 256 L212 234 Z" fill="${hc}"/>`
} as Record<string, string>)[f.hair] || '';
// camiseta
const jersey = `
  <defs><linearGradient id="${u}s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${k.base[0]}"/><stop offset=".55" stop-color="${k.base[1]}"/><stop offset="1" stop-color="${k.base[2]}"/></linearGradient>
    <clipPath id="${u}c"><path d="M52 520 L62 352 Q72 306 128 298 L202 298 Q258 306 268 352 L278 520 Z"/></clipPath></defs>
  <path d="M52 520 L62 352 Q72 306 128 298 L202 298 Q258 306 268 352 L278 520 Z" fill="url(#${u}s)"/>
  ${k.cross ? `<g clip-path="url(#${u}c)"><rect x="112" y="290" width="26" height="240" fill="${k.trim}"/><rect x="40" y="398" width="260" height="28" fill="${k.trim}"/></g>` : ''}
  <path d="M136 298 Q165 340 194 298 L202 302 Q165 356 128 302 Z" fill="${k.trim}"/>
  <image href="${escHtml(crest)}" x="188" y="338" width="40" height="47"/>
  <path d="M90 470 Q165 486 240 470" stroke="${fanShade(k.base[1], .8)}" stroke-width="3" fill="none" opacity=".5"/>`;
return `<svg viewBox="0 0 330 470" class="fbob${f.jump ? ' fjump' : ''}" style="animation-delay:${(-Math.random() * .8).toFixed(2)}s">
  <g class="body">
    ${f.prop === 'scarf' ? '' : ''}
    ${arm('L', P.L, P.cl[0])}${arm('R', P.R, P.cl[1])}
    <rect x="146" y="270" width="38" height="40" fill="${skD}"/>
    ${jersey}
    <g class="head" style="animation-delay:${-Math.random() * 1.6}s">
      ${back}${ear}${earring}
      <ellipse cx="165" cy="245" rx="58" ry="${f.age === 'kid' ? 60 : 64}" fill="${sk}"/>
      ${front}${wrinkles}${cheeks}${paint}${brows}${eyes}${glasses}
      <path d="M160 248 Q165 262 170 248" stroke="${skD}" stroke-width="4" fill="none" stroke-linecap="round"/>
      ${beard}${mouth}
    </g>
    ${scarf}
  </g></svg>`;
}

let flagUid = 0;
// bandera/lienzo que flamea: el contenido se corta en franjas verticales que ondulan con desfase
function waveFlag(x0: number, y0: number, w: number, h: number, kit: KitHincha, crest: string, text: string, amp: number, tf = .64) {
  const id = 'wf' + (++flagUid), N = 18, sw = w / N, G = kit.trim, Y = kit.base[1];
  const cw = Math.min(h * .52, w * .19), avail = w - w * .07 - cw * 1.05, fs = Math.min(h * .42, avail / (text.length * tf));
  const content = `<g id="${id}"><rect x="0" y="0" width="${w}" height="${h}" fill="${Y}"/>
    <rect x="0" y="0" width="${w}" height="${h * .1}" fill="${G}"/><rect x="0" y="${h * .9}" width="${w}" height="${h * .1}" fill="${G}"/>
    <image href="${escHtml(crest)}" x="${w * .03}" y="${h / 2 - cw * .58}" width="${cw}" height="${cw * 1.16}"/>
    <text x="${w * .03 + cw * 1.05 + (w - w * .03 - cw * 1.05) / 2}" y="${h * .5}" dy=".36em" text-anchor="middle" font-family="Poppins,system-ui,sans-serif" font-weight="800" font-style="italic"
      font-size="${fs}" fill="${G}" stroke="#fff" stroke-width="${fs * .09}" paint-order="stroke" letter-spacing="1">${esc(text)}</text></g>`;
  let strips = '';
  for (let i = 0; i < N; i++) {
    const a = amp * Math.pow(i / (N - 1), .8);
    strips += `<div class="fs" data-a="${a.toFixed(2)}" data-d="${(i * .075).toFixed(3)}" style="left:${(x0 + i * sw).toFixed(2)}px;top:${y0}px;width:${(sw + .8).toFixed(2)}px;height:${h}px"><svg width="${(sw + .8).toFixed(2)}" height="${h}" viewBox="${(i * sw).toFixed(2)} 0 ${(sw + .8).toFixed(2)} ${h}"><use href="#${id}"/></svg><i class="fsh"></i></div>`;
  }
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${content}</defs></svg>${strips}`;
}
function fanKit(n: number): KitHincha {
  const p = paletaEquipo(n), nom = (eqS(n).name || '').toLocaleUpperCase('es-CL');
  return { base: [colHex(colRgb(p.c).map(x => x + (255 - x) * .18)), p.c, p.c2], trim: VERDE && /^#[0-9a-f]{2}[c-f]/i.test(p.ac) && colRgb(p.ac)[1] > 120 && colRgb(p.ac)[0] < 90 ? colSombra(p.ac, .4) : p.ac, cross: false, chant: nom ? `¡VAMOS ${nom}!` : '¡VAMOS!' };
}
