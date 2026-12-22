// Pestañas del panel y sus secciones, en orden. Para mover una sección de pestaña basta con moverla aquí.
import type { Component } from 'svelte';
import Partidos from './secciones/Partidos.svelte';
import Tandas from './secciones/Tandas.svelte';
import Mostrar from './secciones/Mostrar.svelte';
import Marcador from './secciones/Marcador.svelte';
import Cronometro from './secciones/Cronometro.svelte';
import Goles from './secciones/Goles.svelte';
import Penales from './secciones/Penales.svelte';
import Campeon from './secciones/Campeon.svelte';
import Musica from './secciones/Musica.svelte';
import Efectos from './secciones/Efectos.svelte';
import BibLogos from './secciones/BibLogos.svelte';
import BibLogosTorneos from './secciones/BibLogosTorneos.svelte';
import BibDatos from './secciones/BibDatos.svelte';
import BibImagenes from './secciones/BibImagenes.svelte';
import BibVideos from './secciones/BibVideos.svelte';
import BibPlantillas from './secciones/BibPlantillas.svelte';
import BibPersonas from './secciones/BibPersonas.svelte';
import Conexion from './secciones/Conexion.svelte';
import Sala from './secciones/Sala.svelte';
import Respaldo from './secciones/Respaldo.svelte';
import Rendimiento from './secciones/Rendimiento.svelte';
import Diseno from './secciones/Diseno.svelte';
import Comentarista from './secciones/Comentarista.svelte';

export interface DefSeccion {
  /** Clave (data-sec): se usa para recordar si está plegada y para el resumen (#sum-clave). */
  clave: string;
  titulo: string;
  /** Clases CSS de la sección ('wide' = ocupa todo el ancho). */
  clase?: string;
  componente: Component;
  /** Si existe, la sección solo se muestra cuando devuelve true (p. ej. Penales, según el partido activo). */
  visible?: (S: Estado) => boolean;
  /** La sección dibuja su propio contenedor (Partidos: una fila por partido). */
  sinMarco?: true;
}
export interface DefPestana {
  clave: string;
  etiqueta: string;
  /** Si tiene punto rojo "al aire", su descripción. */
  aire?: string;
  secciones: DefSeccion[];
}

export const PESTANAS: DefPestana[] = [
  { clave: 'pre', etiqueta: '📋 Pre-Live', secciones: [
    { clave: 'partidos', titulo: 'Partidos', clase: 'wide', componente: Partidos, sinMarco: true },
  ] },
  { clave: 'live', etiqueta: '🔴 OnLive', aire: 'Hay gráficos al aire', secciones: [
    { clave: 'mostrar', titulo: 'Mostrar en pantalla', componente: Mostrar },
    { clave: 'marcador', titulo: 'Marcador', componente: Marcador },
    { clave: 'crono', titulo: 'Cronómetro', componente: Cronometro },
    { clave: 'goles', titulo: 'Goleadores (se muestran en Resultado y Entretiempo)', clase: 'wide', componente: Goles },
    { clave: 'penales', titulo: 'Penales', clase: 'wide', componente: Penales, visible: S => partidoActivo(S).pen },
    { clave: 'campeon', titulo: 'Campeón', clase: 'wide', componente: Campeon, visible: S => lleva(S, 'camp') },
  ] },
  { clave: 'com', etiqueta: '🎙 Comentarista', secciones: [
    { clave: 'comentarista', titulo: 'Formaciones en cancha: cambios y tarjetas', clase: 'wide', componente: Comentarista },
  ] },
  { clave: 'tanda', etiqueta: '📺 Tanda', aire: 'Tanda al aire', secciones: [
    { clave: 'tandas', titulo: 'Tandas', clase: 'wide', componente: Tandas, sinMarco: true },
  ] },
  { clave: 'musica', etiqueta: '🎵 Música', aire: 'Música sonando', secciones: [
    { clave: 'musica', titulo: 'Música de fondo', clase: 'wide', componente: Musica },
  ] },
  { clave: 'fx', etiqueta: '🎆 Efectos', aire: 'Efecto sonando', secciones: [
    { clave: 'efectos', titulo: 'Botonera de efectos', clase: 'wide', componente: Efectos },
  ] },
  { clave: 'bib', etiqueta: '📚 Recursos', secciones: [
    { clave: 'biblogos', titulo: 'Logos de equipos', clase: 'wide', componente: BibLogos },
    { clave: 'biblogostor', titulo: 'Logos de asociaciones y torneos', clase: 'wide', componente: BibLogosTorneos },
    { clave: 'bibdatos', titulo: 'Datos ({variables} para los textos)', clase: 'wide', componente: BibDatos },
    { clave: 'bibimgs', titulo: 'Imágenes', clase: 'wide', componente: BibImagenes },
    { clave: 'bibvideos', titulo: 'Videos', clase: 'wide', componente: BibVideos },
    { clave: 'bibper', titulo: 'Personas de la transmisión (overlay con nombre y rol)', clase: 'wide', componente: BibPersonas },
    { clave: 'bibtpl', titulo: 'Plantillas de tanda', clase: 'wide', componente: BibPlantillas },
  ] },
  { clave: 'sys', etiqueta: '⚙️ Sistema', secciones: [
    { clave: 'diseno', titulo: 'Diseño del panel', clase: 'wide', componente: Diseno },
    { clave: 'conexion', titulo: 'Conexión con OBS', clase: 'wide', componente: Conexion },
    { clave: 'sala', titulo: 'Sala y links', clase: 'wide lnksec', componente: Sala },
    { clave: 'respaldo', titulo: 'Respaldo', componente: Respaldo },
    { clave: 'rendimiento', titulo: 'Rendimiento', componente: Rendimiento },
  ] },
];
