// Recursos de recursos (logos, imágenes y videos propios). La lógica de los datos con {llaves}
// está en src/comun/biblioteca.ts (BibliotecaRecursos).
export type ItemGaleria = { id: string; n: string; src: Url };
export const IMGS_MAX = 12;
export const imagenesBib = (L: Logos): ItemGaleria[] => { const l = L as Logos & { bimg?: ItemGaleria[] }; if (!Array.isArray(l.bimg)) l.bimg = []; return l.bimg; };
export const videosBib = (S: Estado): Recurso<'video'>[] => (S.bib && S.bib.videos) || [];
export const nombreArchivo = (f: File): string => (f.name || 'Archivo').replace(/\.[^.]+$/, '').slice(0, 30);
/** Id corto y único. */
export const idNuevo = (p: string) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
/** "En uso: …" o "Sin usar". */
export const usoTxt = (us: string[]) => (us.length ? 'En uso: ' + us.join(', ') : 'Sin usar');
