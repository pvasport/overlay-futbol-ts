// "Restablecer todo" (la sección Textos, los logos y los colores ya están en Svelte: src/ui/secciones/).
// Las secciones del panel se unen en orden en un solo bloque al compilar (ver orden.json).
/** Valores iniciales; las bibliotecas (logos, imágenes, personas y jugadores con sus fotos) y las paletas propias se conservan. */
function resetAllData() {
  const { lib, bimg, eq, tor } = L, pals = S.palettes, { gente, per } = S, fotos = Object.fromEntries(Object.entries(L).filter(([k]) => /^(per|jug|jid):/.test(k)));
  S = withDefaults(); if (pals) S.palettes = pals; Object.assign(S, { gente, per }); L = Object.assign({}, DEFAULT_LOGOS, fotos, { lib, bimg, eq, tor }); commit(); commitLogos();
}
