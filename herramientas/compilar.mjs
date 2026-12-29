// Compila el TypeScript y arma la carpeta "publicar/" que se sube a GitHub Pages.
// Uso: node herramientas/compilar.mjs        (solo compila a js/)
//      node herramientas/compilar.mjs --dist (compila y arma publicar/)
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync, rmSync, cpSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { minifySync, parseSync } from 'rolldown/experimental';
import { transform as transformarCss, Features } from 'lightningcss';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const local = join(RAIZ, 'node_modules', '.bin', 'tsc');
const tsc = existsSync(local) ? local : 'tsc';

rmSync(join(RAIZ, 'js'), { recursive: true, force: true });
rmSync(join(RAIZ, '.build'), { recursive: true, force: true });
// primero lo común (genera los tipos .d.ts que usan el panel y el overlay), después todo
execFileSync(tsc, ['-b', 'src/mqtt', 'src/comun'], { cwd: RAIZ, stdio: 'inherit' });
execFileSync(tsc, ['-b'], { cwd: RAIZ, stdio: 'inherit' });

// El código heredado (marcado con @ts-nocheck) se escribió para modo no estricto:
// se quita el "use strict" que agrega TypeScript (se deja la línea vacía para no mover los mapas de código).
const jsFiles = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? jsFiles(join(d, e.name)) : e.name.endsWith('.js') ? [join(d, e.name)] : []);
for (const p of jsFiles(join(RAIZ, 'js'))) {
  const s = readFileSync(p, 'utf8');
  if (s.startsWith('"use strict";\n// @ts-nocheck')) writeFileSync(p, s.replace('"use strict";', ''));
}

// Panel y overlay: el código está dividido en un archivo por sección (src/panel, src/overlay); se unen en el
// orden de orden.json (las funciones se pueden usar antes de su declaración). Ver "Páginas selladas" más abajo.
const heredado = {};
for (const x of ['panel', 'overlay']) {
  const orden = JSON.parse(readFileSync(join(RAIZ, 'src', x, 'orden.json'), 'utf8'));
  const partes = orden.map(n => {
    const c = readFileSync(join(RAIZ, 'js', x, n + '.js'), 'utf8')
      .replace(/^\s*"use strict";\s*\n/, '').replace(/\n\/\/# sourceMappingURL=.*\s*$/, '\n');
    return `// ===== ${x}/${n} =====\n` + c;
  });
  heredado[x] = partes.join('\n');
}

// ---- Optimización: menos archivos y más livianos ----
// Minificado completo: se quitan espacios y comentarios, se simplifica el código (compress) y se acortan los nombres.
// Dentro de una página sellada todos los nombres son internos, así que se acortan todos.
const minificar = (nombre, codigo) => {
  const r = minifySync(nombre, codigo, { compress: true, mangle: { toplevel: false } });
  if (r.errors && r.errors.length) throw new Error(nombre + ': ' + JSON.stringify(r.errors[0]));
  return r.code;
};
// Código común (todo en modo estricto): un solo archivo (js/comun.js) en el orden de src/comun/orden.json; lo comparten panel y overlay (caché).
const ordenComun = JSON.parse(readFileSync(join(RAIZ, 'src', 'comun', 'orden.json'), 'utf8'));
const comun = ordenComun.map(n => readFileSync(join(RAIZ, 'js', 'comun', n + '.js'), 'utf8')
  .replace(/^\s*"use strict";\s*\n/, '').replace(/\n\/\/# sourceMappingURL=.*\s*$/, '\n')).join('\n;\n');
// Cliente MQTT propio (src/mqtt) → js/mqtt.min.js
writeFileSync(join(RAIZ, 'js', 'mqtt.min.js'), minificar('mqtt.js', readFileSync(join(RAIZ, 'js', 'mqtt', 'mqtt.js'), 'utf8')));
// Estilos: estilos/*.css (fuente) → css/*.css (minificados; OBS usa Chrome 103)
rmSync(join(RAIZ, 'css'), { recursive: true, force: true }); mkdirSync(join(RAIZ, 'css'));
for (const f of readdirSync(join(RAIZ, 'estilos')).filter(f => f.endsWith('.css'))) {
  const { code } = transformarCss({ filename: f, code: readFileSync(join(RAIZ, 'estilos', f)), minify: true, exclude: Features.LightDark, targets: { chrome: 103 << 16, safari: 15 << 16 } });
  writeFileSync(join(RAIZ, 'css', f), code);
}

// Interfaz del panel en Svelte (src/ui/ → js/ui.js). Antes se revisan sus tipos con svelte-check
// (va en herramientas/revisar-svelte/ porque necesita TypeScript 6; el resto del proyecto usa TypeScript 7).
const chequeo = join(RAIZ, 'herramientas', 'revisar-svelte', 'node_modules', 'svelte-check', 'bin', 'svelte-check');
for (const w of ['src/ui', 'src/ui-overlay']) {
  if (existsSync(chequeo)) execFileSync(process.execPath, [chequeo, '--workspace', w, '--tsconfig', './tsconfig.json', '--fail-on-warnings', '--output', 'human'], { cwd: RAIZ, stdio: ['ignore', 'inherit', 'inherit'] });
}
if (!existsSync(chequeo)) console.log('Aviso: revisión de tipos de Svelte omitida (falta: npm install --prefix herramientas/revisar-svelte)');
const { build } = await import('vite');
await build({ configFile: join(RAIZ, 'vite.config.mjs'), root: RAIZ });   // panel → js/ui.js
// overlay de OBS → js/overlay-ui.js (OBS usa un Chrome integrado más antiguo: se compila para Chrome 103)
await build({ configFile: join(RAIZ, 'vite.config.mjs'), root: RAIZ, build: { target: 'chrome103', lib: { entry: 'src/ui-overlay/main.ts', formats: ['iife'], name: 'OverlayUI', fileName: () => 'overlay-ui.js' } } });

// ---- Páginas selladas (encapsulación) ----
// Cada página es UN archivo: código común + interfaz Svelte + código del panel u overlay, dentro de una función
// en modo estricto. Así nada queda expuesto en window (salvo lo que el código publica a propósito, como PVA_UI),
// ningún otro script puede reemplazar sus funciones, y el minificado puede acortar todos los nombres.
// El cliente MQTT (js/mqtt.min.js) queda aparte: es la interfaz pública con la red (las pruebas lo simulan).
// Para las pruebas se genera además js/<página>.debug.js: igual, más un puente que expone los nombres internos en
// window (no se publica; las pruebas lo cargan en vez del normal).
// (js/comun.debug.js: solo el código común con su puente, para la galería de bloques de las pruebas)
for (const [pag, ui] of [['panel', 'ui.js'], ['overlay', 'overlay-ui.js'], ['comun', null]]) {
  const interfaz = ui ? readFileSync(join(RAIZ, 'js', ui), 'utf8').replace(/\n\/\/# sourceMappingURL=.*\s*$/, '\n') : '';
  const codigo = ui ? comun + '\n;\n' + interfaz + '\n;\n' + heredado[pag] : comun;
  const ast = parseSync(pag + '.js', codigo, { lang: 'js', sourceType: 'script' });
  if (ast.errors.length) throw new Error(pag + ': ' + ast.errors[0].message);
  const nombres = [];   // [nombre, se puede reasignar]
  for (const n of ast.program.body) {
    if (n.type === 'VariableDeclaration') { for (const d of n.declarations) if (d.id.type === 'Identifier') nombres.push([d.id.name, n.kind !== 'const']); }
    else if ((n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') && n.id) nombres.push([n.id.name, false]);
  }
  const puente = ';(()=>{const D=(n,g,s)=>{try{Object.defineProperty(window,n,{get:g,set:s,configurable:true})}catch(e){}};\n' +
    nombres.map(([n, re]) => `D(${JSON.stringify(n)},()=>${n}${re ? `,v=>{${n}=v}` : ''});`).join('\n') + '\n})();';
  if (ui) writeFileSync(join(RAIZ, 'js', pag + '.js'), minificar(pag + '.js', `(()=>{"use strict";\n${codigo}\n})();\n`));
  writeFileSync(join(RAIZ, 'js', pag + '.debug.js'), minificar(pag + '.debug.js', `(()=>{"use strict";\n${codigo}\n${puente}\n})();\n`));
  if (ui) for (const f of [ui, ui + '.map']) rmSync(join(RAIZ, 'js', f), { force: true });   // ya van dentro de la página
}

// Presupuesto de peso (herramientas/presupuesto.json): la compilación falla si una página pesa más de lo permitido.
{
  const { gzipSync } = await import('node:zlib');
  const P = JSON.parse(readFileSync(join(RAIZ, 'herramientas', 'presupuesto.json'), 'utf8'));
  let pasado = false;
  for (const pag of ['panel', 'overlay']) {
    const b = P[pag].archivos.reduce((n, f) => n + gzipSync(readFileSync(join(RAIZ, f)), { level: 9 }).length, 0);
    const pct = Math.round(b / P[pag].max * 100);
    console.log(`Peso ${pag}: ${(b / 1024).toFixed(1)} KB comprimido (${pct}% del máximo ${(P[pag].max / 1024).toFixed(0)} KB)`);
    if (b > P[pag].max) { pasado = true; console.error(`✖ ${pag} supera su presupuesto de peso: optimiza el cambio o ajusta herramientas/presupuesto.json`); }
  }
  if (pasado) process.exit(1);
}

if (process.argv.includes('--dist')) {
  const D = join(RAIZ, 'publicar');
  rmSync(D, { recursive: true, force: true }); mkdirSync(D);
  for (const x of readdirSync(RAIZ)) {
    if (/\.(html|css)$/.test(x) || ['sw.js', 'robots.txt', 'favicon.png', 'apple-touch-icon.png', 'css', 'icons', 'logos', 'img', 'musica', 'efectos', 'videos', 'lib3d'].includes(x)) cpSync(join(RAIZ, x), join(D, x), { recursive: true, filter: f => !/\.md$/i.test(f) });   // sin notas de desarrollo
  }
  // de js/ solo lo que usan las páginas (los archivos sueltos y mapas intermedios quedan fuera)
  mkdirSync(join(D, 'js'));
  for (const f of ['mqtt.min.js', 'panel.js', 'overlay.js']) cpSync(join(RAIZ, 'js', f), join(D, 'js', f));
  writeFileSync(join(D, '.nojekyll'), '');
  console.log('Listo: publicar/');
}
