# Refactoring a TypeScript — plan por etapas

Versión nueva del marcador PVA SPORT. La versión original (`overlay-futbol`) sigue siendo la de las transmisiones
hasta que se decida el cambio. Cada etapa termina con todas las pruebas en verde (`bash pruebas/correr.sh`).

## Reglas
- Misma apariencia y mismas funciones (refactoring: cambia el orden interno, no lo que se ve).
- Datos del navegador con prefijo propio `pva2_` y cachés `pva2-*`: nunca se tocan los datos de la versión original (`ofb_`).
- Mensajes MQTT con el mismo formato (compatible); para probar se usa una sala distinta.
- **Todo cambio debe quedar optimizado** (pedido del usuario, 20261207): reemplazar en vez de sumar, quitar lo que queda sin uso, no agregar librerías pesadas, y medir con `herramientas/medir.py` cuando el cambio afecte la carga o la memoria.

## Estructura
```
src/comun/     lógica compartida (sin nada visual) — TypeScript estricto salvo tanda.ts (dibujo de bloques)
  tipos.ts          modelo de datos: Estado = ConfigPartido + EstadoVivo, Logos, Planteles, Tanda, Biblioteca
  constantes.ts     servidores, estado por omisión, posiciones, esquemas…
  modelo.ts         salas, reloj, planteles, once titular, holograma, grupos de datos
  almacen.ts        Almacen: guardado en el navegador (prefijo pva2_)
  conexion.ts       Conexion: 3 servidores MQTT, duplicados, confirmaciones
  monitor-red.ts    MonitorRed: retardo de avisos y cortes
  store.ts          Store: único dueño de los datos, bloqueo "Partido en curso"
  plan-tanda.ts     PlanTanda: tipos de bloque, perfiles, secuencia, tiempos y reparto
  cache-medios.ts   CacheMedios: videos en memoria y su reproducción
  musica.ts         MotorMusica
  paletas.ts        Paletas
  biblioteca.ts     BibliotecaRecursos: datos con {llaves}, logos, imágenes, videos
  tanda.ts          vista de la tanda (dibujo de cada bloque)
src/overlay/   un archivo por gráfico (vista-marcador, vista-tanda, vista-holograma, vista-campeon…) + main
src/panel/     lógica de cada sección (seccion-marcador, seccion-tanda, seccion-biblioteca…)
src/ui/        interfaz del panel en Svelte 5 (→ js/ui.js)
  App.svelte          cabecera + pestañas + vistas previas
  datos.ts            pestañas y sus secciones, en orden
  estado.svelte.ts    estado de la interfaz (pestaña, secciones plegadas, vistas previas, modo noche/día)
  componentes/        Cabecera, BotonTema, Pestanas, Seccion (plegable), VistasPrevias, AvisoBloqueo, Campo, BotonConfirmar
  panel/              contexto (puente con src/panel/), previsualización, conexión, biblioteca, utilidades
  secciones/          una por sección, con su lógica (Tanda y Música: aún solo el marcado)
src/ui-overlay/ overlay de OBS en Svelte 5 (→ js/overlay-ui.js): un componente por gráfico (graficos/)
src/contrato-panel.d.ts  lo que el panel le entrega a Svelte (ContextoPanel)
estilos/       CSS separado de la lógica (panel.css, overlay.css, tanda.css)
```
Panel y overlay: sus archivos se unen en orden (`orden.json`) en un solo bloque al compilar, igual que la versión original.
El panel carga primero `js/ui.js` (Svelte, compilado con Vite) y después el código de siempre, que encuentra
los elementos por su id. Se comunican por `window.PVA_UI` (estado de la interfaz, ver `src/panel/puente-ui.d.ts`).

## Etapas
| | Etapa | Estado |
|---|---|---|
| 1 | Base: TypeScript, compilación, publicación automática (GitHub Actions), pruebas | ✅ |
| 2 | Modelo de datos tipado: ConfigPartido / EstadoVivo / Biblioteca | ✅ |
| 3 | Núcleo en clases: Store, Conexion, MonitorRed, MotorMusica, CacheMedios, PlanTanda, Paletas, Almacen | ✅ |
| 4 | Overlay: un archivo por gráfico + CSS aparte | ✅ (vistas aún con `@ts-nocheck`, se tipan de a una) |
| 5 | Panel: un archivo por sección + bloqueo **"Partido en curso"** | ✅ (secciones heredadas aún con `@ts-nocheck`) |
| 6 | Importar datos de la versión actual (Sistema → Respaldo) | ✅ |
| 7 | Biblioteca: datos con `{llaves}`, logos, imágenes (📚 en el editor de la tanda), videos (subida a GitHub) | ✅ |

### Tipado fino ✅
Ya no queda ningún archivo con `@ts-nocheck`.
- `src/comun/` (núcleo, vista de la tanda, Biblioteca): TypeScript **estricto** completo.
- `src/panel/` y `src/overlay/`: revisión de nulos y de tipos activa; los parámetros de funciones antiguas aún pueden
  quedar sin tipo explícito (`noImplicitAny: false` en esos dos proyectos). Siguiente paso posible: activarlo y tipar esos parámetros.

### Redes 3G/4G
- **Avisos livianos:** cada cambio viaja solo con lo que cambió (`/delta`, ~200 bytes) y el estado completo se guarda
  en el servidor 1 s después (para quien se conecte tarde). Con dos paneles, los cambios se encadenan y el estado completo
  diferido nunca pisa un cambio más nuevo. `?sindelta` desactiva los avisos livianos (pruebas).
- **Audio y video juntos:** si la tanda lanza la música y OBS aún la prepara, la tanda espera a que suene (máx. 1,5 s).
- Ya estaban: videos y música listos de antemano, copias en disco (service worker) y medidor en Sistema.

### Interfaz
- **Modo noche / día** del panel (botón 🌙/☀️ en la cabecera, se recuerda en el navegador). El overlay de OBS no cambia.

### Svelte (por etapas)
| | Etapa | Estado |
|---|---|---|
| S1 | Herramientas: Svelte 5 + Vite → `js/ui.js`; revisión de tipos con svelte-check (`herramientas/revisar-svelte/`, usa TypeScript 6) en cada compilación y en GitHub Actions | ✅ |
| S2 | Toda la página del panel en componentes; pestañas, secciones plegables, vistas previas y modo noche/día en Svelte | ✅ |
| S3 | Lógica de cada sección en su componente (ver abajo) | ✅ 21 de 21 |
| S4 | Overlay de OBS: un componente Svelte por gráfico (`src/ui-overlay/` → `js/overlay-ui.js`, 12 KB comprimido, carga igual de rápido). El dibujo en vivo y las animaciones siguen en `src/overlay/` (TypeScript directo, por rendimiento en OBS) | ✅ |

#### S3: cómo está hecho
- El código del panel (`src/panel/`) le entrega a Svelte un **contexto con tipos** (`src/contrato-panel.d.ts`, armado en
  `src/panel/puente.ts`): estado del partido, logos, listas, tanda, `commit`, `toast`, bloqueo, respaldo, conexión…
  Cada sección en Svelte usa **solo** ese contexto: no depende de nombres internos de otras secciones.
- `src/ui/panel/contexto.svelte.ts`: `estado()` entrega una copia del estado por cada redibujo (reactiva: la pantalla
  se actualiza sola) y `cambiar(f)` cambia el estado real y lo envía.
- Las 21 secciones están en Svelte con su lógica: Equipos, Formaciones, Holograma, Textos, Colores · Mostrar en
  pantalla (con su pre-visualización), Marcador, Cronómetro, Goleadores, Penales, Campeón · Tanda (perfiles, control,
  lista con arrastre, editor, plantillas, reparto del tiempo, General) · Música (temas, motor local, medidor, apagado
  automático) · Biblioteca (Datos, Logos, Imágenes, Videos) · Conexión con OBS (+ indicador de la cabecera), Sala y
  links, Respaldo, Rendimiento.
- Se eliminó `paintPanel` (la función que redibujaba todo el panel a mano).
- Quedan en `src/panel/` solo las bases compartidas: sincronización con los servidores, guardado local, bloqueo
  "Partido en curso", resúmenes de los títulos, canal de la pre-visualización, sugerencias de {llaves}, el contenido
  de la tanda y su envío a OBS (lo usan también el respaldo y las paletas) y los datos de música que llegan de OBS.
- Orden de carga: código común (`js/comun/`) → interfaz Svelte (`js/ui.js`) → resto del panel (`js/panel.js`).

Corrección: en modo día, el nombre de la pestaña activa salía en blanco sobre blanco.

### Otros
- Video **ARFA Azul** retirado (tenía el texto de muestra "YOUR LOGO"); las tandas que lo usaban pasan solas a la versión Verde.

## Logos por grupos y modo día (20261207-03)

- `L.eq` (equipos) y `L.tor` (asociaciones/torneos) en temas propios `/logoseq` y `/logostor`; `S.teamN.logoId` y `S.leagueLogoId` (vacío = automático por nombre). Resolución en `modelo.ts`: `logoDeEquipo`, `teamLogo`, `logoDelTorneo`, `leagueLogo`; `migrarLogos` convierte el formato antiguo. Prueba: `pruebas/test_logos.py`.
- Modo día: bloque "MODO DÍA · pensado para pleno sol" al final de `estilos/panel.css`.

## Diseños del panel (20261207-04; Compacto eliminado en 20261207-06)

- Sistema → Diseño del panel (`src/ui/secciones/Diseno.svelte`); estado `diseno` en `src/ui/estado.svelte.ts` (localStorage `pva2_diseno`: `{d, auto}`), atributo `data-diseno` en `<html>`.
- Las secciones clásicas quedan SIEMPRE montadas (la música, la tanda y el código heredado dependen de ellas); los diseños nuevos agregan su pantalla "en vivo" (`src/ui/disenos/Vivo*.svelte`) y "Todos los controles del partido" (`<details>` con las secciones de la pestaña).
- Acciones compartidas por todos los diseños: `src/ui/panel/acciones.ts` (gol, tarjetas, reloj, teclas, TOMAR, sacar todo, música).
- Estilos: `estilos/disenos.css` (todo bajo `.dz-*` / `main.dz-modo-*`). Prueba: `pruebas/test_disenos.py`.
- El diseño Compacto (menú lateral y atajos de teclado) se eliminó a pedido: si quedó guardado en un equipo, se vuelve al Clásico. Los botones del selector usan `data-opcion` (no `data-diseno`, que es el atributo de `<html>`).

## Seguridad (20261207-07) · revisión de arquitectura

- Todo lo que llega por MQTT se trata como no confiable: `escHtml`, `colorSeguro`, `urlSegura` e `idSeguro` en `src/comun/modelo.ts`. `teamLogo`/`leagueLogo` devuelven direcciones validadas; la tanda valida sus colores (`TND_seguro`) y escapa ids y videos; campeón e hinchas escapan el logo.
- `Conexion.handle`: mensajes de hasta 8 MB, JSON sin `__proto__`/`constructor`/`prototype`, estructura revisada por tema (`esObjeto`, `logosValidos`).
- CSP en `control.html` y `overlay.html` (meta). OJO: el script en línea del modo día de `control.html` está autorizado por su hash sha256; si se cambia, hay que recalcular el hash en la CSP.
- La librería MQTT vive en `vendor/mqtt-5.10.1/` (sin CDN ni `document.write`).
- El overlay en pre-visualización solo acepta `postMessage` de su ventana padre del mismo sitio; el panel no funciona incrustado en otro sitio (`src/ui/main.ts`).
- Prueba: `pruebas/test_seguridad.py` (un "atacante" publica datos maliciosos en la sala).
- Pendiente del usuario: revocar la llave de GitHub actual y usar una de grano fino sobre un repositorio aparte (S3).

## Táctil completo y errores de OBS (20261207-08)

- Táctil: periodo (1T, Entretiempo, 2T, Final), tiempo agregado (+1 a +5 y Quitar), ±1 min, tarjetas amarilla/roja por equipo con corrección y "− gol". Acciones nuevas en `acciones.ts`: `fijarPeriodo`, `tiempoAgregado`, `PERIODOS`.
- Botón en previo con cuenta regresiva (`cuenta` en `previsualizacion.svelte.ts`), en "Mostrar en pantalla" y en las teclas de Consola/Táctil.
- Avisos flotantes sobre la barra inferior en Táctil, con `role="status"`; cabecera compacta en Táctil.
- Errores del overlay de OBS (`error` y `unhandledrejection`) viajan con el informe `/musicst` (`st.fallo`): el indicador de la cabecera muestra "⚠ Error en OBS" y Sistema → Conexión el detalle (5 minutos).

## Pendientes de la revisión (20261207-09)

- Pruebas en paralelo: `PARALELO=n bash pruebas/correr.sh` (2 por omisión). Las que miden tiempos reales o animaciones largas (`SOLAS`) corren solas al final.
- F2: la copia local de cada sala ya no repite las bibliotecas de logos; sin espacio se borran copias de salas antiguas y, si no alcanza, se avisa. Al abrir se borran salas sin uso hace más de 60 días (quedan siempre las 5 más recientes). Prueba: `test_guardado.py`.
- U2: en Táctil "Desliza para lanzar la tanda" queda fijo sobre la barra inferior. U5: foco visible. U7: confirmación propia (`confirmacion.svelte.ts` + `Confirmacion.svelte`, `PVA_UI.confirmar` para el código heredado). U8: "Deshacer" 10 s (`deshacer.svelte.ts`; envuelve las acciones de `acciones.ts`; nunca deshace avisos de gol/tarjeta ni el bloqueo).
- F6: un video de tanda que ya estaba al aire antes de abrir el overlay retoma en su segundo. Además se corrigió un error antiguo: al apagar y volver a encender la tanda, el video quedaba detenido (`TND_vid` reiniciaba su contador). Prueba: `test_video_retoma.py`.
- S5: `limitarDatos` en `conexion.ts` (textos 20.000 caracteres, imágenes data:image 3 MB, listas 500, 10 niveles).
- F3: `pruebas/test_webkit.py` corre en GitHub Actions (`.github/workflows/pruebas-webkit.yml`), donde se puede descargar WebKit.
- `src/overlay` con `noImplicitAny: true` (ayudantes `eqS`/`eqDe` en `base.ts` para leer equipos con tipo).

## Logos: equipos y asociaciones separados (20261207-10)
- Biblioteca de equipos (`L.eq`, tema /logoseq v2): solo equipos. Ya no incluye los logos incluidos y nunca sirve como logo del torneo.
- Biblioteca de asociaciones (`L.tor` + incluidos): el torneo hereda de aquí. Las asociaciones también pueden ser equipo (`candidatosEquipo` = eq + asociaciones sin `solo`), salvo `solo: 'torneo'` (ARFA fijo; las propias con la casilla "Solo campeonato").
- Se vaciaron los logos de equipos en todas las salas: al abrir una sala con /logoseq sin `v: 2`, el panel la vacía, publica la nueva y guarda lo borrado en este navegador (`pva2_logos_equipos_borrados`, por sala). El overlay ignora la biblioteca antigua. Copia del navegador en `pva2_logos_equipos2` (la clave antigua queda como respaldo). Los respaldos sin `logosEqV: 2` no traen logos de equipos.

## Optimización (20261207-11)
- Medido con `herramientas/medir.py` (celular de gama media simulado: CPU 4× más lenta, 4G lenta 150 ms / 1,6 Mbps; servidor MQTT real local).
  | | Antes | Después |
  |---|---|---|
  | Panel listo (celular) | 9,6 s | 4,0 s |
  | Overlay listo | 9,7 s | 3,4 s |
  | Memoria JS panel / overlay | 13,7 / 11,2 MB | 4,9 / 2,1 MB |
  | Peso comprimido (JS+CSS) panel / overlay | ~246 / ~193 KB | ~130 / ~75 KB |
  | Archivos JS por página | 16 | 4 |
- Cliente MQTT propio `src/mqtt/mqtt.ts` → `js/mqtt.min.js` (5 KB; reemplaza mqtt.js de 320 KB). MQTT 3.1.1 por WebSocket: cola sin conexión, QoS 1 con reenvío, latido, reconexión. Probado contra un servidor real (aedes) en `pruebas/test_mqtt_real.py` (mensajes de 2,5 MB, paquetes partidos/juntos, caída y vuelta del servidor).
- Código común en un solo archivo `js/comun.js` (orden en `src/comun/orden.json`), panel/overlay/comun minificados sin renombrar globales ni `compress` (el código heredado comparte globales). CSS fuente en `estilos/`, minificado a `css/`.
- Logos incluidos y PNG de iconos reducidos (mismos nombres de archivo): 400 KB → 78 KB y 116 KB → 42 KB.
- Panel en computador: con la música apagada ya no descarga el tema (3,5 MB + ~60 MB de memoria) salvo con "Escuchar aquí".
- Se quitó código y CSS sin uso (BROKER_URL, idSeguro, musicaSonando, saveUI, estilos hg-stats).
- No hecho (no conviene ahora): dividir `js/ui.js` por secciones (requiere módulos ES; el código heredado depende de globales) y pasar la lógica de `src/panel` a Svelte.

## Plan futuro: front, backend y base de datos (guardado 20261207, sin fecha)
- Planilla con el desglose, costos y lista de lo que hay que crear: https://claude.ai/artifact/K3dKS8dsDfWmRy12ka6NdV
- Estimación: 13–19 días hábiles (≈ 2,6–3,8 semanas) más pruebas en partidos reales.
- Por etapas: 1) servidor MQTT privado (EMQX) + cuentas → 2) base de datos (Postgres) y archivos de logos/videos → 3) traspaso de datos actuales y pruebas.
- Cuándo: cuando haya suficientes clientes como para que administrar logos, respaldos y cuentas a mano se vuelva un problema. La etapa 1 sola ya quita los límites más grandes.

## Seguridad OWASP Top 10:2025, correcciones en código (20261207-12)
Revisión completa: https://claude.ai/artifact/M3xC9RV7Xo4WTjBz3djxMY
- A09/A01 · Aviso de intrusos: cada mensaje lleva `dev`, el identificador persistente del navegador (`DISPOSITIVO`, `pva2_dispositivo`). Un cambio en vivo de un dispositivo no conocido muestra "¿Es tuyo?" (`src/ui/panel/intrusos.svelte.ts`); registro de los últimos 50 en Sistema → Conexión. Avisa, no impide: el identificador se puede falsificar (lo impide el servidor privado con cuentas).
- A07 · Sala: aviso si el código tiene menos de 8 caracteres y botón "Mover todo a una sala nueva" (`src/ui/panel/sala.ts`, mudanza por sessionStorage).
- A02 · `?broker`/`?brokers` solo hacia `BROKERS_CONOCIDOS` o localhost; CSP `connect-src` con los servidores exactos; `img-src`/`media-src` sin `https:` externas (`urlSegura` igual).
- A10 · El cliente MQTT corta paquetes de más de 9 MB; el panel avisa errores inesperados (una vez por minuto).
- A04 · Llave de GitHub: por omisión solo en memoria de la página; "Recordar" y "Olvidar llave".
- A03 · Workflows con `npm ci` y acciones fijadas por commit; `lib3d/ORIGEN.md` con las sumas de three.js r160 verificadas (la prueba las comprueba).
- Al agregar el servidor EMQX privado: sumarlo a `BROKERS_CONOCIDOS` y a `connect-src` en control.html y overlay.html.

## Base lista para funciones nuevas (20261208-13)
- Publicación con compuerta: `publicar.yml` corre toda la batería en GitHub (Chrome del servidor, Playwright 1.63.0, aedes para `test_mqtt_real`, `PARALELO=3`, `REINTENTAR=1`: una prueba que falla se repite una vez sola). Solo si todo pasa se publica.
- `pruebas/correr.sh` termina con error si algo falla, y una prueba que no llega a probar nada cuenta como falla. Capturas de pantalla en `/tmp/ov/`.
- Presupuesto de peso en la compilación (`herramientas/presupuesto.json`): panel 140 000 B, overlay 82 000 B comprimidos (hoy ~95 % y ~92 %).
- `src/panel` con `noImplicitAny`: todo el código revisa tipos de forma estricta. Se quitó `confirmClick` (sin uso: lo reemplazó `BotonConfirmar`).
- README: lista de control "Agregar una función".

## Servidores públicos y/o privado (20261208-14)
- Sistema → Conexión con OBS: interruptores "Públicos" y "Privado" (al menos uno) y, para el privado, usuario y clave del panel y de OBS. Se guarda en este navegador (`pva2_red`, `pva2_priv_panel`, `pva2_priv_obs`) y se aplica recargando.
- Privado: EMQX Serverless `wss://d6461e9b.aka.us-east-1.emqxsl.com:8084/mqtt` (`SERVIDOR_PRIVADO`, en la CSP). Usuarios `panel` y `obs` creados en EMQX.
- El link de OBS lleva `?red=publico|privado|ambos` y, con el privado, `#u=obs&p=…` (después de #: no viaja a servidores web). Las vistas previas usan los mismos servidores y el usuario del panel. Sin `?red=`, OBS usa los públicos (los links antiguos siguen igual).
- Cliente MQTT: usuario y clave; si el servidor responde "usuario o clave incorrectos" (4/5) deja de reintentar y el panel lo muestra.
- EMQX Serverless acepta hasta 1 MB por mensaje: los mensajes de más de 250 000 caracteres salen en partes (`…/tema/parte/k`, "id\nk\nn\n" + pedazo) y un aviso corto en el tema; quien recibe los arma. Las partes sobrantes de una versión anterior más larga se borran.
- Pruebas: `herramientas/broker-local.cjs` imita al EMQX (USUARIOS, MAX_MENSAJE); `pruebas/test_privado.py` (20 comprobaciones). Para probar: `?publicos=` y `?privado=` aceptan servidores locales.

## Partidos de la jornada (20261208-15)
- Pre-partido → Partidos (`src/ui/secciones/Partidos.svelte`): varios partidos, uno activo (`S.partidos`, `S.partidoActivo`). El activo vive en el estado de siempre; los demás guardan su copia en `partidos[i].datos` (`CLAVES_PARTIDO`: equipos, torneo, textos, reloj, período, descuento, penales). `activarPartido` intercambia las copias. Salas anteriores: quedan como partido 1 (45 min, Penales sí, Extra Tiempo no).
- Por partido: minutos por tiempo (`MINUTOS_TIEMPO` 10–45), Extra Tiempo (`et`, `etMin` 10/12/15 o manual 1–30) y Penales (`pen`). Sin Penales se ocultan la sección y el botón. Los períodos salen de `periodosDe` (1T, Entretiempo, 2T, [Extra Tiempo 1 y 2], [Penales], Final) y `ponerPeriodo` deja el reloj pausado al inicio de cada tiempo.
- Reloj congelado al final del tiempo (`relojVisible`) y descuento automático +mm:ss en panel y OBS mientras no haya uno manual; goles "45+2" (`minutoDeJuego`). También en los Extra Tiempos.
- Con el candado "Partido en curso" no se cambia de partido; si el reloj corre, pide confirmación.
- Biblioteca de logos: se quitaron los botones Local / Visita / Torneo (se elige en Partidos o Equipos).
- Pruebas: `pruebas/test_partidos.py` (35 comprobaciones). Peso del panel: ~99 % del presupuesto; la próxima función debe ahorrar peso o subir el presupuesto a propósito.


## Orden del código · etapa 1: polimorfismo de la tanda (20261208-16)
- `src/comun/bloques-tanda.ts`: registro `TND_TYPES` con todo lo de cada tipo de bloque (campos, muestra, ícono, mínimo, prioridad, franja, ajuste de textos, firma, duración y dibujo). Reemplaza la lista de casos de `TND_render`, la cadena de `TND_sig`, `TND_secs` y las tablas sueltas `TND_BASE`, `TND_OIC`, `TND_NOSTRIP`, `TND_MIN`, `TND_PRIO`, `TND_FIT` y la lista `TND_OTHER` (ahora sale del registro).
- `TND_def(tipo)` da la definición de un tipo; `TipoTanda` = los tipos que existen. El resumen del panel (`resumen` en `src/ui/panel/tanda.svelte.ts`) es un `Record<TipoTanda, …>`: si se agrega un tipo y falta su resumen, la compilación falla.
- Verificado: el dibujo, la duración, la firma, el mínimo y el peso de los 23 tipos son idénticos a la versión anterior. Peso: panel −44 B, overlay −34 B.

## Orden del código · etapa 2: abstracción del guardado (20261208-17)
- Todo lo que se guarda en este navegador pasa por `Almacen` (src/comun/almacen.ts): leer, leerTexto, guardar, borrar, `propias(inicio)` (claves de esta versión) y `credencial(clave)` (usuario y clave del servidor privado, antes repetido en dos archivos). Se quitaron ~30 accesos directos a `localStorage` con su propio try/catch y JSON.parse (panel, overlay, interfaz). Las claves físicas no cambian (`pva2_…`): nada guardado se pierde.
- `Almacen` se carga primero (src/comun/orden.json) porque `constantes` y `modelo` lo usan al abrir.
- Servidores: ya tenían su abstracción (interfaz `Servidor` + clase `Conexion`); no se cambió.
- Peso: panel −296 B, overlay −42 B.

## Orden del código · etapa 3: páginas selladas (encapsulación) (20261208-18)
- Cada página es un solo archivo: `js/panel.js` (común + interfaz Svelte + panel) y `js/overlay.js` (común + gráficos Svelte + overlay), dentro de una función en modo estricto. Antes ~470 nombres (funciones y variables) quedaban en `window`: cualquier script o extensión podía leerlos o reemplazarlos. Ahora solo lo publicado a propósito (`PVA_UI`, `MUS`, `SWINFO`, `swAsk`, `P3D_STATUS`, `MUE`). El minificado acorta todos los nombres internos.
- `js/mqtt.min.js` sigue aparte (interfaz pública con la red; las pruebas lo reemplazan por uno simulado).
- Pruebas: `js/*.debug.js` (con un puente a `window`, no se publican); `pruebas/rangeserver.py` los entrega salvo con `&prod`. `test_seguridad` verifica las páginas publicadas (`&prod`): funcionan y no exponen su código.
- La galería de bloques de prueba pasó de `_galeria.html` (se publicaba) a `pruebas/galeria.html` (usa `js/comun.debug.js`).
- Ya no se publican los mapas de código de la interfaz (`ui.js.map`, `overlay-ui.js.map`).
- Peso: panel 134,7 → 132,1 KB; overlay 75,9 → 73,9 KB (comprimidos). Arranque del panel igual (medido con CPU ×4 más lenta).
- Pendiente de decisión: pasar cada archivo a módulo con import/export explícitos (encapsulación también por dentro). Es un cambio grande; ver informe.

## Partidos con asociaciones y equipos (20261208-19)
- Catálogo normalizado: asociaciones en la biblioteca de asociaciones (`L.tor` + incluidas) y equipos en la de equipos (`L.eq`), cada equipo con `a` = id de su asociación y `ab` = abreviatura (hasta 8). Los partidos guardan solo ids (`team.logoId`, `leagueLogoId`): un logo se guarda una vez y cambiarlo lo cambia en todos los partidos.
- Catálogo inicial `datos/catalogo.json` (no pesa en la página: se descarga solo la primera vez). Se agrega una vez por sala (`S.semilla`); lo que ya existe (mismo id o nombre) no se toca y lo borrado no vuelve. AFLP pasó a llamarse "Asoc. Los Placeres".
- Logo sin imagen: `srcLogo` dibuja un escudo con las iniciales (SVG). `abreviar` propone la abreviatura (TRANQUE VERGARA → TVE).
- Partido DEFAULT (`def`, no se borra). Tipo de torneo por partido (`tipo: 'asoc'` = organiza ARFA, los equipos son asociaciones; si no, de equipos: el torneo es la asociación). `elegirEquipo` pone nombre, abreviatura y logo.
- Ahora también son de cada partido: colores (la lista de paletas sigue compartida), holograma (posición, estilo, filas, jugador) y formación (vista, hinchas). Los partidos guardados toman al migrar los valores que había.
- Editar un partido no activo: `partidoEditado` / `vistaPartido` / `edicion` / `cambiarEdicion` (src/ui/panel/contexto.svelte.ts) muestran el estado con lo propio de ese partido; Equipos, Formaciones, Holograma, Textos y Colores lo usan. Al activar un partido, sus colores llegan también a la tanda.
- OBS: abreviaturas de más de 5 letras se achican para que el marcador no se alargue.
- Pruebas: `pruebas/test_catalogo.py` (29). El servidor de pruebas no entrega el catálogo (las demás pruebas parten con bibliotecas vacías).
- Peso del panel: 135,2 KB de 137 (99 %).

## Partido como contenedor (20261209-20)
- Pre-partido = filas de partidos (`src/ui/secciones/Partidos.svelte`); cada fila contiene sus Ajustes y las secciones Equipos, Formaciones, Holograma, Textos y Colores (ya no están sueltas en la pestaña). Una fila abierta a la vez: `ui.partidoEdit` (la primera vez, la del activo; '' = todas cerradas), que también es el partido que editan esas secciones (`vistaPartido`). Crear/abrir/expandir en `src/ui/panel/partidos.ts`.
- Barra de pestañas: ＋ Crear partido (solo en Pre-partido; partido nuevo en blanco) y un solo botón ⇕ (si algo está cerrado abre todo; si todo está abierto, cierra).
- Por partido: `form`, `holo`, `camp` = false si no lleva formaciones, holograma o campeonato. `botonHabilitado(S, id)` oculta sus botones (Mostrar en pantalla, Teclas al aire) y la sección Campeón; apagarlo en el partido activo saca ese gráfico de pantalla.
- Tanda: los tipos con `req` (xi → form, path → holo, champ → camp) se saltan solos si el partido activo no lo lleva (`TND_omitido`, `TND_corre`; `TND_plan(T, S, now)` ahora recibe el estado). No cuentan en el total ni en el reparto; cada bloque así dice "Habilitado / Deshabilitado en el partido".
- Abreviaturas: hasta 12 letras; en OBS se achican desde 6 letras.
- Pruebas: `pruebas/test_contenedores.py` (22). Peso del panel: 136,1 de 137 KB (100 %).

## Una tanda por partido (20261209-21 y -22)
- Canal "/tanda" = `ConjuntoTandas { v: 2, tandas: { [idPartido]: Tanda }, tpl }`: las plantillas de bloques son compartidas (en memoria cada tanda apunta a `tpl` del conjunto; `TND_paraGuardar` no las repite). `TND_conjunto` entiende también una sola tanda (versiones anteriores: pasa a ser la del DEFAULT).
- Panel (`src/panel/seccion-tanda.ts`): `TS` = conjunto; `TT` = la tanda de la fila abierta (`UI.tdPartido`; si no, la del activo); `tdActiva()` = la del partido activo. `tdAsegurar()` (en cada repintado): cada partido con su tanda (copia de la DEFAULT, o de `Partido.tdDe` al duplicar) y ninguna tanda sin partido.
- Al aire solo la tanda del partido activo (`esActiva()` en src/ui/panel/tanda.svelte.ts); las demás se revisan en la Pre-visualización (`S.tanda.pid` solo en la pre-visualización; OBS usa `TND_pidAire`). Cambiar de partido con la tanda al aire pide confirmación y la apaga. La música sigue a la tanda activa.
- Pestaña Tanda en filas (`Tandas.svelte`) con la fila Global (`TandaGlobal.svelte`): Datos ({variables}, ya existían), Imágenes y Videos (salieron de la pestaña Biblioteca, que queda con los logos).
- Imágenes nombradas: los bloques guardan `lib:<id>` (imágenes de la Biblioteca o logos) y se resuelven al dibujar (`BibliotecaRecursos.resolverBloque`). Las imágenes copiadas dentro de las tandas pasan solas a Imágenes cuando ya llegaron los logos (`tdImagenesALib`, `logosVistos`).
- Minificado completo (compress) activado: −2,3 KB panel, −3,9 KB overlay. Máximo del panel: 137 → 145 KB (autorizado). Panel 137,0 KB (95 %), overlay 71,1 KB (89 %).
- Pruebas: `pruebas/test_tandas.py` (24).
- (-22) La tanda de un partido no activo usa los datos de SU partido (equipos, marcador, textos): `estadoDePartido(S, pid)` en la lista del panel y en la Pre-visualización (overlay `tS()`). Pruebas: test_tandas (25).

## Revisión general (20261209-23)
- Seguridad: npm audit sin vulnerabilidades; todo HTML armado con texto del usuario pasa por escape; colores validados; CSP intacta.
- Error corregido: el escudo con iniciales (sin logo) fallaba si la abreviatura traía caracteres fuera de Latin‑1 (emoji, Ł…); ahora usa solo A‑Z/0‑9.
- Menos código: componente único `FilaPlegable` para las filas de Partidos y Tandas (antes la cabecera se repetía 3 veces); estilos sin uso (`.step`, `#tCh1/#tCh2`); `export` que nadie usaba; comentarios de eslint (el proyecto no usa eslint).
- Rendimiento medido: estado con 5 partidos ≈ 8 KB, copia del estado 0,3 ms, repintado 0,85 ms. Pendiente opcional: el contenedor de tandas (≈ 40 KB con 5) se reenvía completo en cada edición.

## Biblioteca: único lugar que guarda contenido (20261209-24)
- La fila Global de Tandas desaparece: Datos (`{variables}`), Imágenes y Videos pasan a Biblioteca, junto a los logos. Mismos datos, sin migración.
- Nueva sección Biblioteca → Plantillas de tanda: ahí se ven y se quitan; la tanda solo las usa ("＋ Nuevo bloque desde plantilla") y las guarda ("💾 Guardar como plantilla").
- Sin atajos de subida fuera de Biblioteca: se quitaron "Otro logo" (Equipos), "＋ Subir logo" (Textos) y "📁 Subir" en las imágenes de la tanda (queda 📚 para elegir de la Biblioteca).

## Biblioteca, cierre (20261209-25)
- Los logos de torneo se quitan solo en Biblioteca (la galería de Textos ya no tiene ✕).
- La marca de agua de la tanda se nombra (`lib:id`) como los bloques; las copias antiguas pasan solas a Biblioteca → Imágenes.
- `{llave}` que no existe en Biblioteca → Datos: ya no se muestra en OBS, y el panel avisa bajo el texto que la usa.

## Nube con Firebase, etapa 1 (20261212-26)
- Inicio de sesión con correo y contraseña (Firebase Authentication, plan gratis). En la web publicada el panel lo pide siempre; en pruebas locales solo con `?nube`.
- Todo lo que el panel guarda en el servidor MQTT (estado, logos, listas, tanda) también va a Firestore (`usuarios/{uid}/temas/…`), junto a la sala del usuario (`perfil`). Al entrar en cualquier navegador se abre su sala y se cargan sus datos, aunque el servidor MQTT no tenga nada; después se reenvían a MQTT para OBS.
- Catálogo compartido (bibliotecas de logos de equipos y de asociaciones): `catalogo/…`, lo leen todos y solo lo guarda el administrador.
- Sin la librería de Firebase (se usan sus servicios web directo): el panel sube ~3 KB.
- Pendiente (etapa 2): overlay de OBS con su usuario de solo lectura y copia diaria del catálogo en GitHub.

## Una URL de panel, una sala por cuenta (20261212-27)
- Con la nube, el panel tiene una sola URL (`control.html`, sin `?sala=`): sin sesión no se conecta a ninguna sala; al entrar abre la sala guardada en la cuenta (`perfil`).
- Cuenta sin sala: toma la que ya usaba ese navegador (así el link de OBS no cambia) o crea una con código seguro.
- "Recrear sala (código nuevo)" reemplaza a "Mover todo": lleva los datos al código nuevo y lo guarda en la cuenta; los demás navegadores de la cuenta pasan solos a la nueva. "Crear sala nueva (vacía)" ya no aparece con la nube.
- Usuario nuevo: ya en su primer ingreso carga el catálogo compartido; si no es administrador, la Biblioteca de logos queda de solo lectura.

## Catálogo del administrador para los usuarios (20261212-28)
- Usuario que no es administrador: su catálogo (asociaciones, equipos, logos) es exactamente el de la nube del administrador; reemplaza lo que tenga el navegador o el servidor MQTT de su sala, y se reenvía a su sala para OBS. No se siembra `catalogo.json` en sus salas.
- Al volver a la pestaña del panel, el usuario recarga el catálogo (ve los cambios del administrador sin recargar).

## Administrador: catálogo junto (20261213-29)
- Al entrar, el administrador junta el catálogo de la nube con el de su sala (lo que esté en uno solo queda en ambos; si está en los dos, gana el de la sala) y el resultado va a la nube y a la sala: siempre tiene todo y los usuarios heredan lo mismo.
- El resumen de Biblioteca → Logos de equipos muestra "N equipos · M asociaciones" para comparar catálogos de un vistazo.

## Catálogo al día y borrados que no vuelven (20261213-30)
- Con el panel abierto, el catálogo se revisa cada minuto (si la pestaña se ve) y al volver a la pestaña: los usuarios ven los cambios del administrador sin recargar.
- El administrador junta sala y nube comparando con lo último que su navegador vio igual en ambos (base): lo agregado en cualquiera queda, lo borrado en cualquiera no vuelve, y un logo cambiado solo en la nube gana sobre la copia sin cambios de la sala.

## Carga desde la nube más rápida y segura (20261217-31)
- Aviso "☁ Cargando tus datos…" que tapa el panel hasta que llegan los datos de la nube (se suelta a los 10 s sin internet): una edición hecha antes ya no puede ganarle a lo guardado.
- Perfil y todos los temas en una sola consulta a Firestore (batchGet); las partes de los temas largos, juntas en una segunda.
- La llave de acceso (1 hora) se recuerda mientras la pestaña esté abierta (sessionStorage): al recargar no se pide de nuevo. "Salir" la borra.
- Prueba: varias cuentas en el mismo navegador, cada una con su sala y sus datos.

## Overlay inferior "Lower" con 6 diseños (20261218-32)
- Botón "Lower" en Durante el partido → Mostrar, Consola y Táctil: 1er toque = Pre-visualización, 2º = al aire, un toque lo oculta; "Sacar todo" también. Se oculta solo mientras sale una tanda y vuelve al terminar.
- Sección "Lower" en cada partido: 6 diseños con miniatura (Barra clásica, Tarjeta de vidrio, Diagonal colores de equipo, Escudos grandes, Estilo TV, Cinta con logo PVA). Campeonato = título de la Presentación, división = subtítulo, nombres y escudos de los equipos; cada campo se puede cambiar solo para el partido y ↺ vuelve a heredar.
- Colores: paleta del partido; los diseños 3 y 5 usan además un color por equipo (automático: el dominante del escudo; se puede elegir).
- Un solo gráfico (#lower, data-d) con los datos del partido (clave `lower` del estado, sin temas MQTT nuevos); salas antiguas toman el diseño 1 y todo heredado.

## Overlay "Personas": nombre y rol de quienes transmiten (20261219-33)
- Biblioteca → Personas de la transmisión: lista guardada (nombre, rol con sugerencias, red social, foto opcional reducida a 200 px WebP, "Presente"); hasta 20. Viaja en el estado (`gente`) y la foto en los logos de la sala (`per:<id>`): sin temas MQTT nuevos, se guarda en la nube y en el respaldo; "Restablecer todo" la conserva.
- 6 diseños con miniatura (Clásica, Placa con logo PVA, Píldora, Dúo de a dos, Foto grande, Esquina con red social) e interruptores para mostrar u ocultar foto (sin foto: iniciales), red social y nombre con rol.
- En pantalla: Fijo, 5, 8 o 12 s. Botón por presente en Mostrar en pantalla (previo y aire, como los demás) y "↻ Rotar presentes" (también tecla "Personas" en Consola y Táctil): uno tras otro, de a dos en Dúo; con segundos se oculta solo al final, en Fijo cambia cada 8 s y deja al último.
- Excluyente con el Lower del partido; se oculta mientras sale una tanda; "Sacar todo" lo saca. Un pedido viejo (OBS recién abierto) no vuelve a salir.

## Foto de jugador junto a la formación (20261219-34)
- Se quitan los hinchas animados de la formación (código, CSS y opción); el dibujo de hinchas y banderas queda solo para el banner de campeón. El selector de camiseta pasa a Equipos como "Colores 3D (holograma, campeón, penales)".
- 10 plantillas de jugador (img/jugadores: N.webp sin fondo, generadas con IA en Canva; Nm.webp con las zonas cuerpo / cuello y puños), giradas de lado y mirando a cámara.
- Formaciones → "Foto de jugador", por equipo (se guarda por su nombre en los logos de la sala: `cam:<NOMBRE>`, auspiciador `aus:<NOMBRE>`): diseño (sin foto, 1 Lateral, 2 Al otro lado, 4 Cancha + halo, 6 Panel de color), rostro 1–10 o al azar (fijo por partido), camiseta (colores sacados del logo o propios con ↺, liso / líneas / franjas / mitades / banda, escudo y auspiciador opcional) y vista previa.
- El panel arma la imagen (src/ui/panel/camiseta.ts: la tela toma la luz y las sombras de la foto; fondo del diseño y bordes difuminados) y la deja en `fj1`/`fj2` (diseño en `fjd1`/`fjd2`); el overlay solo la muestra y corre la tarjeta al otro lado. Panel: presupuesto 145 → 150 KB.

## Jugador 3D con pelota (20261219-35)
- `lib3d/jugador.glb`: el mismo personaje con 4 animaciones de Mixamo: espera (Offensive Idle), recepción (Receive Soccerball, sin la carrera inicial y en el lugar), dominadas (Kick Up Soccerball) y celebración (Victory). 13,4 → 13,9 MB.
- `lib3d/player3d.js`: secuencia general en vez de "espera + celebración": recibe un pase → conduce → 3 dominadas (la última manda la pelota fuera de cuadro) → celebra sin pelota → vuelve a empezar.
- Pelota dibujada en el código (sin archivos): pase y dominadas guionados con los puntos medidos del pie al cargar; al conducirla, física simple (gravedad, piso, roce y empuje de pies y canillas) sin alejarse del jugador. Respeta el portal de entrada/salida y el modo liviano (sin sombra).
## Foto de jugador: escudo y auspiciador ajustables (20261219-36)
- Por equipo y por separado para el escudo y el auspiciador: "Estampado en la tela" (toma pliegues y sombras; si no, va sólido encima), transparencia 0–70 % (por omisión estampado y 15 %), corrimiento horizontal y vertical, tamaño 50–200 % y ↺ "A su lugar". En el diseño 2 la posición se refleja sola.

## Colores del jugador 3D por equipo (20261219-37)
- Pre-partido → Equipos: "Colores del jugador 3D" con camiseta, detalles (cuello y puños) y short y medias; cada uno con selector o escrito (#RRGGBB, #RGB, R,G,B o rgb(R,G,B); lo inválido avisa y no se guarda), botones rápidos (ANFA Quillota, Los Placeres), ↺ Del logo y degradado de la camiseta (vertical, horizontal, dos diagonales o ángulo libre).
- Se guardan por el nombre del equipo en `L['c3d:' + NOMBRE]` (viajan con los logos y sirven en todos sus partidos); lo que no se define sale del logo.
- `src/comun/colores.ts`: lectura de colores escritos, colores del logo (antes en `src/ui/panel/camiseta.ts`, ahora compartido con el overlay) y colores 3D de un equipo.
- `lib3d/player3d.js`: sin los dos kits fijos ni la cruz de Quillota; los colores cambian en el lugar (el jugador no sale y vuelve a entrar).
- El selector de 2 opciones queda solo para Campeón, Penales y Formación ("Colores de Campeón, Penales y Formación").

## Pestañas renombradas y Comentarista (20261219-38)
- Pestañas: Pre-partido → **Pre-Live**, Durante el partido → **OnLive**, Biblioteca → **Recursos** (solo los nombres y los textos del panel; las claves internas `pre`, `live`, `bib` no cambian).
- Nueva pestaña **🎙 Comentarista** (`com`, `src/ui/secciones/Comentarista.svelte`, acciones en `src/ui/panel/comentarista.ts`): las dos canchas con la Formación del partido **al aire** (local a la izquierda) y su banca. Tocar un jugador abre su menú:
  - ⇄ Cambio (doble toque): el que entra toma el puesto exacto del que sale; el que sale pasa a la banca marcado ▼ y puede volver a entrar. `S.subEv` → overlay "SUSTITUCIÓN EN {equipo}" 10 s bajo el marcador (▼ rojo sale, ▲ verde entra).
  - 🟨 Amarilla y 🟥 Roja (doble toque): suman al contador del equipo como el + del Marcador; el aviso bajo el marcador lleva número y nombre (`cardEv.p`). La roja saca al jugador de la cancha (puesto vacío) a la banca, expulsado: ya no se puede elegir.
  - Lo que le pasó a cada jugador: `team.ply['num|nombre'] = { y, r, o }` (se borra al reiniciar el partido).
- Los cambios y expulsiones valen con el bloqueo "Partido en curso" (`ContextoPanel.conPermiso`); Deshacer también.
- Peso máximo del panel: 150 → 158 KB (autorizado por el usuario).

## Comentarista para iPad (20261220-01)
- Las dos canchas siempre lado a lado (una debajo de la otra solo en celulares, < 600 px); camisetas y letras se ajustan al ancho de cada cancha (unidades `cqw`, con valores fijos para Safari antiguo); botones de 44 px; en Safari sin estilo de botón, sin destello al tocar y sin zoom con el doble toque (`touch-action: manipulation`).
- Nombres en dos líneas (primera palabra arriba, el resto abajo) para botones más angostos.
- Banca en dos columnas con una línea vertical al medio (pares hacia abajo).
- Menú del jugador flotante abajo, siempre completo en pantalla; cada opción de cambio muestra la posición en gris translúcido (la del plantel para los suplentes; el puesto que ocupa para los de la cancha).
- Solo en Comentarista: botón para ocultar las vistas previas hacia el costado (`ui.pvLado`, se recuerda); las canchas usan todo el ancho.
- Prueba WebKit con iPad vertical (820×1180) y horizontal (1180×820).

## Jugador 3D: short y medias por separado (20261220-02)
- Colores del jugador 3D: **Camiseta**, **Short** y **Medias**, cada una con su color y degradado opcional hacia su **propio segundo color** (vertical, horizontal, diagonales o ángulo libre); **Detalles** (cuello y puños) aparte. Un solo editor (snippet `prenda`) para las tres.
- Datos: `{ cam, det, sho, med }` con cada prenda `{ c, c2, g, a }`. Lo guardado antes (`{ c1, c2, c3, g, a }`) se lee igual: c3 pasa al short y a las medias; el degradado de la camiseta sigue hacia Detalles.
- Por omisión: camiseta y detalles del logo; short = camiseta oscurecida; medias = short; segundo color = Detalles.
- `lib3d/player3d.js`: una sola función de degradado para las tres prendas (centro y tamaño de cada una; en las medias, igual en cada pierna) y mezcla de colores como la ve el ojo.

## Comentarista: reglas de tarjetas (20261220-03)
- Hasta 2 amarillas por jugador: la 2.ª (botón "🟨🟥 2.ª amarilla: expulsión", con doble toque) lo expulsa como la roja: sale de la cancha a la banca y queda bloqueado. Suma solo al contador de amarillas (decisión del usuario: dos amarillas = roja para el jugador, pero el Marcador cuenta 2 amarillas). Aviso rojo "DOBLE AMARILLA" con el jugador (`cardEv.type = 'yellow2'`).
- Roja directa: igual que antes (doble toque, expulsión). Deshacer revierte la expulsión y el contador.

## Aviso EXPULSIÓN (20261220-04)
- Una expulsión desde el Comentarista (roja o doble amarilla) muestra 10 s "EXPULSIÓN EN {equipo}" con tarjeta roja (amarilla detrás en la doble amarilla), número, nombre y el motivo ("Tarjeta roja" o "Doble amarilla"), aunque el marcador esté oculto. Reutiliza el aviso de SUSTITUCIÓN (`aviso10` en src/overlay/animaciones.ts). La 1.ª amarilla y las tarjetas del + del Marcador siguen con el aviso chico.

## Repositorio privado: menos minutos de GitHub y sitio sin información (21-dic-2026)
- GitHub (Publicar): con cada cambio corre un set rápido (test_all, test_ui, test_bug, test_svelte, test_seguridad, test_persist, test_nube, test_mqtt_real; ~4 min) y publica. La batería completa: botón "Run workflow" (completa = sí) y, siempre, antes de cada cambio fuera de GitHub. Pruebas WebKit: solo con el botón.
- index.html sin información del proyecto; robots.txt y "noindex" en todas las páginas; lo publicado no lleva notas .md.
- El panel (control.html, js/panel.js, css/panel.css y css/disenos.css) queda detrás de Cloudflare Access (solo el correo del administrador); overlay.html y lo que usa quedan abiertos para OBS.

## Servidor MQTT privado nuevo (20261221-01)
- El EMQX Serverless anterior se borró por inactividad; el nuevo es m800cf70.aka.us-east-1.emqxsl.com (WSS 8084, /mqtt). Cambiado en constantes.ts y en connect-src de la CSP (control.html y overlay.html). Usuarios panel y obs: se crean en EMQX (Access Control → Authentication) y se escriben solo en el panel (Sistema → Conexión con OBS → Servidores en uso).

## Monitoreo de música con el iPhone bloqueado (20261221-02)
- Con "Escuchar aquí": sesión de audio "playback" (iOS 16.4+, sigue sonando bloqueado y con el interruptor de silencio), Media Session (tema y pausa/sigue en la pantalla bloqueada; pausar solo silencia el teléfono) y, al volver a la página, despierta el audio y se pone al día con el estado. La música de la transmisión sigue saliendo solo de OBS.

## Favicon PVA SPORT (20261221-03)
- favicon.png (64) y apple-touch-icon.png (180): logo PVA blanco sobre fondo azul oscuro, declarados en panel, overlay e inicio. Antes no había ícono y el navegador mostraba el de tranquevergara.cl.

## Medidor real de OBS y vuelta del audio en iPhone (20261221-04)
- El overlay manda el pico de cada canal 4 veces por segundo mientras suena (mensaje corto en /musicst con lv); el medidor del panel lo usa en cualquier equipo ("📡 Nivel real de OBS"); si no llega, usa la copia local.
- Audio dormido = "suspended" o "interrupted" (iOS); un toque (touchend/click) lo despierta. Al volver al navegador tras más de 1,5 s fuera, el panel crea un audio nuevo que entra donde va OBS (MP3 guardados).

## Botonera de efectos e himno (20261222-01)
- Pestaña 🎆 Efectos (FX_LISTA en musica.ts): S.fx = {id, seq, at}. El overlay toca el audio con el motor de música (ganancia propia fxG, entra al medidor) y, si el efecto tiene video, lo muestra a pantalla completa (#fx, z-index 30) a la par y durante la misma duración. Solo eventos "fresh": al reconectar no se repite. Primer efecto: Pirotecnia (10 s, pico limitado).
- Himno del Campeonato Nacional (ini3, Comienzo): silencio inicial recortado y volumen igualado. Derechos de la ANFP (aviso en la sección).
- Peso del panel al 99%: lo siguiente que crezca necesita cargar secciones aparte o subir el máximo.

## Pirotecnia con video transparente y volumen de efectos (20261222-02)
- Video de pirotecnia con croma verde recortado una sola vez (chromakey + despill) a WebM VP9 con alfa, 1280x720 (se decodifica liviano en OBS). Sincronía: video adelantado 0,2 s, parte central alargada con cruces de 0,4 s y apagado natural al final; audio y video duran 8 s.
- En OBS el video queda en memoria y cargado en el reproductor; sigue al audio (latencia de salida incluida) acelerando o frenando hasta 10 %, y salta solo si se separa más de 0,3 s. Se oculta con un fundido que termina con el audio.
- Volumen general de efectos (S.fx.vol, 80 % por omisión). Cada audio de efecto se normaliza al agregarlo: loudnorm -16 LUFS, pico -1,5 dB.
- Máximo del panel: 158 a 165 KB.

## Videos PVA 2027 en la tanda (20261222-03)
- Bloque "Video PVA SPORT": 7 versiones nuevas (`videos/clips/pva-2027-*.mp4`, 1080p, 6 s, sin audio, 1,8 MB cada una). Archivos nuevos: OBS los baja una sola vez y conserva los que ya tenía (`MEDIA_VER` no cambia).
## Lista global de equipos, Mis equipos y "Partido y equipos" (20261223-01)
- Asociaciones y clubes en el código (LOGOS_INCLUIDOS + EQUIPOS_INCLUIDOS), logos WebP en logos/asociaciones y logos/equipos/<asociación>/. Primera: Forestal (AFFA) con 11 clubes, nombres cortos. Inmutables desde la página.
- Recursos: solo "Mis equipos" (L.eq, sin asociación): crear, renombrar, abreviatura, logo, borrar. Se quitaron la sección de asociaciones, el catálogo inicial (datos/catalogo.json) y el catálogo compartido de la nube (cada cuenta guarda lo suyo).
- Una lista vacía de un servidor no borra Mis equipos; solo se publica vacía si se borró el último a propósito (vacia: true).
- Pre-Live: "Ajustes del partido" + "Equipos" = una sección "Partido y equipos". Menú por lado: clubes de la asociación (primero), Mis equipos y "✍ Otro". Conocido = nombre y abreviatura fijos (fijarEquipos, en todos los partidos); solo "Otro" se escribe, con "＋ Guardar en Mis equipos". Un nombre escrito igual a un club o a uno de Mis equipos pasa a ser ese equipo.

## Cambios del 23-dic (20261223-02)
- Vistas: sin el aviso amarillo encima de la VISTA PREVIA (la revisión de tanda deja "Cerrar revisión" debajo). Nombres: AL AIRE y VISTA PREVIA.
- Sin aviso de "otro dispositivo" con la cuenta iniciada (solo se anota en el registro).
- Pirotecnia con cada gol: S.fx programado 2 s después en el mismo cambio que el gol (fxConGol); se cancela si se quita el gol antes (− gol o Deshacer: fxQuitarGol). Interruptor S.fxGol en Efectos.
- Sin selector de kit (qui/aflp): Campeón, Penales, Formación, hinchas y tanda usan paletaDe (colores del jugador 3D o del escudo). Con fondo verde, un verde vivo se oscurece en el Campeón.
- Jugador 3D en la formación: FotoEquipo.j3d (celebra | domina), a la derecha (P3D side formacion, modo, key); reemplaza a la foto. El del holograma tiene prioridad.
- Consola: ¡GOL! sin abreviatura, periodo, ⟲ Reiniciar reloj y ✕ Tarjetas por equipo (doble toque). Penales: Central | Barra TV y Gol | Falló | ↶ en una fila. Tandas: solo la del partido activo. Textos de ayuda de Música, Tandas y Penales con .solopc (ocultos en pantallas táctiles).

## Ambiente de estadio en Efectos (20261223-03)
- Dos ambientes neutros en loop (AMB_LISTA, `efectos/ambiente-neutro-*.mp3`, -18 LUFS, vuelta de 3 a 83 s), mezclados desde una grabación propia. El archivo ya viene empalmado: el loop no lleva el cruce de la música (MUS_XF), que subiría 3 dB por ser el mismo sonido.
- Canal propio en MotorMusica (ambG) con su volumen: S.amb = { id, vol, tanda? }. Suena con la música y los efectos; al recargar OBS vuelve a entrar. Solo a mano; no entra en Deshacer ni en los respaldos.
- Al encender la tanda Entretiempo (ambConTanda) queda apagado y OBS lo desvanece en 4 s desde que la música de la tanda suena. Comienzo y Final no lo tocan.
- OBS guarda los dos en disco y decodifica solo el que suena (~30 MB); el panel solo los baja con "Escuchar aquí".

## Túnel a la cancha en la tanda (20261223-04)
- Bloque "Video PVA SPORT": versión nueva "🏟️ Túnel a la cancha" (`videos/clips/pva-tunel.mp4`, 1080p 30 fps, 13 s, sin audio, 7 MB: el recorrido del túnel hasta el destello blanco, con 0,5 s de blanco al final). OBS lo baja una sola vez con los demás clips (`MEDIA_VER` no cambia).
- Salida en blanco (TND_CLIPS_BLANCO / TND_finBlanco): cuando un video que termina en blanco llega al final, la capa `#tflash` (blanco, z-index 8) se desvanece en 1,1 s sobre lo que viene. Si es el último bloque, la tanda se apaga sin la cortina de colores (40 ms en vez de 480 ms) y el blanco se abre directo a la transmisión; si sigue otro bloque, se abre sobre ese bloque. Si lo cortan a mano antes del final, sale con la cortina de siempre.
## Versión visible y "Buscar actualización" (20261223-05)
- Sistema → Versión: la de este panel y la publicada (leída de control.html, siempre de internet). Se revisa sola al abrir, cada 15 min y al volver a la página; si hay una nueva, avisa. "Actualizar" actualiza el service worker, borra la caché de páginas y código (no la de medios) y recarga.

## Ajustes de la cuenta sincronizados (20261223-06)
- Servidores en uso, usuario y clave del privado (panel y OBS) y llave de GitHub se guardan en la nube (usuarios/{uid}/privado/ajustes; si las reglas no lo permiten, en temas/ajustes con aviso) y se aplican en todos los equipos de la cuenta. Gana el más nuevo (at). Al cambiarlos se publica /cuenta (sin datos) y los demás paneles los leen y se reconectan; también al abrir, al volver a la página y cada minuto. Diseño del panel y tema siguen por equipo.
- Máximo del overlay: 80 a 84 KB (el aviso /cuenta va en la conexión común).
- 20261223-07: el aviso /cuenta se espera (confirmación del servidor, máx. 2 s) antes de recargar; avisos durante una lectura no se pierden; se revisa al reconectar. Sin comparar relojes: la nube manda y un cambio local sin subir queda pendiente (ajustes_pend).
- 20261223-08: carga y orden de los cambios.
  - Marca de orden (m) en cada mensaje: nunca menor que lo ya visto de otro equipo (relojes distintos no dejan cambios "más viejos"); sentAt sigue siendo la hora real (cronómetro).
  - cargaLista: nada se envía ni se guarda en el navegador hasta terminar la primera carga (servidor y, con cuenta, nube: trasNube). Lo pedido antes queda pendiente sin prioridad y se envía al terminar.
  - Tandas: no se crean ni se borran tandas por partido hasta tener los partidos (la tanda llegaba antes que el estado en partes y se reiniciaba).
  - Variables globales {llave} en todos los textos del estado (lower incluido).
  - Jugador 3D: texturas que el navegador no lee (createImageBitmap en OBS) se recuperan como imagen común.
  - Prueba nueva: pruebas/test_carga.py.
- 20261223-09: cuenta regresiva con minutos y segundos (campo sg, 0 a 59; minutos 0 a 120; TND_segsCuenta / TND_mmss). Bloques cuya duración fijan sus campos (durPropia: cuenta regresiva y cortina de salida; y los videos): el campo Duración se muestra bloqueado con el tiempo real. Miniatura Consola y resúmenes con TND_secs. Campos numéricos con su mínimo y máximo. Prueba nueva: pruebas/test_cuenta.py.
- 20261224-01: tanda que volvía atrás con el teléfono abierto.
  - Lo guardado no se deja en la cola de un servidor desconectado (la cola lo publicaba viejo al reconectar); queda pendiente.
  - Al reconectar (y en el arranque) lo pendiente se reenvía solo si sigue siendo lo más nuevo (marcaConocida > t: gana lo del servidor).
  - Mensajes guardados más viejos que lo conocido se ignoran también en vivo (no solo retenidos).
  - Vista Previa: solo con el botón (interruptor #tdView); la fila de la lista solo elige el bloque; encendida sigue al bloque editado, al cambiar de perfil y al borrar; se apaga si ese perfil sale al aire.
  - Guardado de la tanda visible (#tdGuardado) y botón ☁ Guardar (#tdGuardar) que la comprueba leyendo la nube.
  - Prueba nueva: pruebas/test_tanda_sync.py.

## Tercer ambiente y cruce de 6 s (20261224-02)
- "🥁 Barra con bombo" (`efectos/ambiente-barra.mp3`, vuelta de 3,184 a 128,297 s, -18 LUFS): bombo y repique sin voces con el Ambiente neutro 2 debajo, para que el público siga igual al cambiar. Grabación usada con permiso, según el usuario.
- Pasar de un ambiente a otro: AMB_CRUCE = 6 s con curva de energía constante (curvaCruce); antes 1,5 s lineal, que hundía el volumen. Si se cambia a mitad de un cruce, cada uno sigue desde el volumen que lleva. Encender y apagar siguen en 1,5 s y la tanda Entretiempo en 4 s.
- 20261224-03: túnel de salida e himno.
  - Con el video del túnel (clip pva-tunel) entra el ambiente Neutro 1 al 50 % (AMB_TUNEL): el panel lo deja programado en S.amb.desde al lanzar o mover la tanda (ambConTunel, una vez por tanda: S.tanda.ambTunel) y OBS lo hace entrar justo en ese instante. Sigue hasta la tanda Entretiempo.
  - Himno (unaVez): suena una vez, nunca en loop ni con la música automática; botón 🇨🇱 Himno en el panel táctil (Consola y Táctil). Mientras suena, el ambiente baja a AMB_HIMNO (30 %, ~1,5 s) y vuelve a su volumen de a poco (~4 s) al terminar o detenerlo (ambNivel, en el overlay).
  - La música de Entretiempo entra siempre con su tanda, aunque "Música automática con la tanda" esté desactivado.
  - Prueba nueva: pruebas/test_himno.py.
- 20261224-04: tandas con varios equipos, mezclador del ambiente y ajustes de música.
  - Reloj común = el de OBS: el overlay de OBS usa su propio reloj; cada panel estima su desfase con OBS (notarObs, el menor de los avisos /musicst recientes) y escribe las horas del estado en la hora de OBS; la vista previa usa el del panel (desfaseObs). Antes el desfase salía del último mensaje de cualquier equipo y la tanda automática saltaba (bloques que volvían, cuenta regresiva con números que saltaban) con el teléfono abierto.
  - Marca de orden sin tope: un equipo con el reloj muy adelantado ya no deja "viejos" los cambios de los demás (imágenes de Recursos que no llegaban).
  - Pre-visualización: la tanda solo con la Vista Previa encendida (la que está al aire se ve en Al Aire y OBS).
  - Encender una tanda con otra al aire cambia directo en un toque; Entretiempo y Final desvanecen el ambiente.
  - Comienzo sigue con la música que ya sonaba.
  - Mezclador del ambiente como OBS (MezcladorAmbiente.svelte): un fader para los tres, medidor estéreo con el nivel real de OBS (alv) y el fader en el nivel real (ag: baja al 30 % con el himno y vuelve). Medidor compartido con la Música (src/ui/panel/medidor.ts).
  - Prueba nueva: pruebas/test_tanda_obs.py.
- 20261224-05: tanda robusta a cambios en caliente y túnel con ambiente en cualquier tanda.
  - TND_plan automático por AVANCE (TND_SEG): cada equipo recuerda el bloque al aire y su hora real de inicio; al terminar pasa al siguiente de la lista vigente. El ancla (S.tanda) solo la cambian las órdenes. Editar duraciones, ☑, agregar/borrar/mover bloques o el reparto del total no reinicia ni salta lo que está al aire.
  - Overlay: tBuild reconcilia (conserva los bloques sin cambios; el del aire re-armado sigue donde iba) y el contenido nuevo del mismo partido ya no reinicia el bloque al aire (antes tandaElegir borraba tKey).
  - Túnel: interruptor "🔊 Con ambiente" (b.amb, por omisión sí) en el video del túnel; ambEfectivo: al empezar ese video (en cualquier tanda) entra Neutro 1 al 50 % si es más nuevo que S.amb.at; el panel lo guarda en el estado. Encender cualquier tanda desvanece el ambiente (ambConTanda, justo antes del inicio).
  - Prueba nueva: pruebas/test_tanda_caliente.py.
- 20261225-01: teléfono y iPad: cabecera en tres líneas (DÍA/NOCHE | Partido; OBS y círculos F/P por servidor MQTT), reloj de la Consola en una fila fija, periodos 1T · 2T · Final y tiempo agregado con selector deslizante que confirma al detenerse.
- 20261225-02: teléfono y iPad: cabecera B4a, pestañas G4 en grupos, tanda K3 (un toque por tanda, barra por bloques en verde) y música deslizable S1/D2 (componente Deslizador común con el tiempo agregado). Se quitó la migración de logos del formato anterior a diciembre; presupuesto del panel 167 KB.
- 20261225-03: entrada de la tanda (opción A): OBS mide lo que tardó en mostrar el primer bloque (espera de la música + cortina) y corre la tanda ese tiempo (TND_ENTRADA), así el primer bloque dura completo; lo avisa en /musicst al panel y la vista previa lo toma del panel.
- 20261225-04: teléfono/iPad: tocar una tarjeta de tanda solo la elige; vuelve el botón grande (verde "Encender", rojo "Apagar" la que está al aire). Música: al detener se guarda la posición (musParar) y la barra queda quieta (musPosVista).
- 20261225-05: la tarjeta de la tanda al aire mantiene el fondo de tecla (antes se pintaba entera de verde y no se leía "al aire").
- 20261226-01: sección Efectos (EfectosMini) en la Consola de teléfono/iPad y en el Táctil: ambientes (un toque enciende/cruza, otro apaga), volúmenes de ambiente y efectos con − y + de a 5 %, y Pirotecnia (un toque lanza, otro detiene). Las acciones pasan a acciones.ts (efectoTocar, efectoVolumen, ambienteAlternar, ambienteVolumen) y las usan también la pestaña Efectos y el mezclador.
- 20261226-02: se agrega Real Horizonte (REAL H) a los clubes de Forestal, con su logo (publicado sin batería, a pedido del usuario).
- 20261228-01: «Sin asociación» (LOGO_NINGUNO) para partidos sin logo de torneo; el − del marcador quita también el último goleador; link de OBS corto con el privado (usuario fijo de solo lectura OBS_LECTOR, sin campos de OBS en el panel); pestaña Efectos con ambientes en botones chicos (nombre corto), medidor horizontal y volúmenes − / + (componente VolumenPM, común con la Consola y el Táctil).
- 20261228-02 (rama alineacion-3d): formación en estadio 3D, tercera vista de Formaciones (lineupMode '3d').
  - lib3d/alineacion3d.js (módulo aparte, se baja solo al usarlo; sus logos en lib3d/alineacion/): estadio, cancha, tarjetas que giran, cabecera y cortinas en un lienzo transparente (#a3d). Todo sale del segundo en que va la alineación. src/overlay/vista-alineacion3d.ts le pasa el once, los colores del equipo (los propios o los del escudo) y las fotos.
  - Mando al aire (Mando3D.svelte, bajo las teclas de Consola, Táctil y Mostrar en pantalla): Pausar (termina la línea y espera), Siguiente línea, Que siga sola, Cierre con logo, y cortinas sueltas PVA / local / visita. Viaja en S.show (luAt, luPos, luHasta) y S.cort; las paradas, en LU3D_PARADAS.
  - Fotos por jugador (FotosJugadores.svelte, src/ui/panel/fotos.ts): en L['jug:' + UID] y su encuadre en la misma clave + '#'; máximo 80 en total. Sin foto: silueta.
  - "Tu cámara" = sin estadio (fondo transparente); con el modo liviano la imagen queda quieta cuando el equipo está completo.
  - Presupuesto del panel a 170 KB, autorizado por el usuario (28-dic-2026).
  - Prueba nueva: pruebas/test_alineacion3d.py.
- 20261228-03 (rama alineacion-3d): cada jugador tiene un UID (uidJugador): nace del equipo y el nombre sin tildes y queda fijo; un nombre corregido en el plantel o en el once (esCorreccion: hasta 2 letras o un apellido agregado) apunta al mismo UID (L['jid:…']) y el antiguo sigue valiendo. Las fotos van por UID (L['jug:' + uid]). Otro jugador en el mismo puesto no toma la foto; las que quedan sin jugador se avisan para reasignarlas; "Restablecer todo" las conserva; también puede llevar foto quien está escrito a mano en el once.
- 20261229-01 (rama alineacion-3d): cámaras del estadio 3D. S.lu3d.v elige entre 9 (tabla VISTAS de lib3d/alineacion3d.js: de dónde parte y dónde termina cada una); S.lu3d.m = final en movimiento (se mece con el equipo completo; no en modo liviano); S.lu3d.i = en las laterales, el local va a la derecha (si no: local a la izquierda, visita a la derecha). Las tarjetas se dibujan de atrás hacia adelante según la cámara. La prueba revisa que las 11 tarjetas queden enteras en las 44 combinaciones de cámara, esquema, equipo y lado. Para no pasar los 170 KB: comparación de nombres más corta, estilos repetidos unidos y variables light/dark sin uso fuera del CSS.
- 20261229-02: fotos de jugadores aseguradas en Firebase (van en el tema /logos de la cuenta). Al subirlas, el panel guarda en el momento, lee de vuelta y avisa «Guardada y comprobada en la nube» (nubeComprobar, la misma comprobación del botón Guardar de la tanda). Cada foto pesa a lo más 80 mil caracteres; Safari no crea WebP: usa JPEG, o PNG más chico si viene recortada. Con el tope de 80 fotos cabe en un guardado de Firestore (10 MB) y en un mensaje (8 MB). Prueba nueva: test_fotos_nube. Sale a producción junto con el estadio 3D y sus 9 cámaras (20261228-02 a 20261229-02).
- 20261229-03: estadio 3D igual en todas las pantallas. (1) Memoria: al cambiar colores o equipo se suelta toda la memoria de video (antes quedaban ~40 MB retenidos cada vez: sombras y objetos repetidos); las vistas del panel usan una versión liviana (sin suavizado, sombras y tarjetas más chicas, la mitad de los cuadros) y sueltan el 3D 4 s después de terminar. (2) Si el equipo quita el 3D (contexto WebGL perdido), el estadio se rearma solo (hasta 3 intentos); antes esa pantalla quedaba con el fondo blanco y la cancha lavada. (3) Tiempo: OBS informa la demora con que partió (musicst a3) y las vistas y los mandos la usan; un cambio mientras se arma ya no adelanta la animación; pausar y seguir no rearman nada. (4) Color: "Detalles" se respeta aunque no se defina Camiseta. Prueba nueva: test_a3d_pantallas. (5) Guardado: al abrir gana siempre la copia más nueva; antes una copia atrasada de la nube podía reemplazar un cambio ya confirmado por el servidor en vivo si este había perdido los datos (remoteWins).
- 20261230-01: la VISTA PREVIA funciona como el PREVIO de un switcher: marcador + solo lo preparado (sinGraficos en modelo.ts). Al salir al aire el gráfico se va de ahí y se ve en AL AIRE; antes se quitaba y volvía a entrar. Incluye todo lo de 20261229-03, que no se publicó por separado.
- 20261230-02: banner CAMPEÓN nuevo (motion design C3): franjas con los colores del equipo, título que cruza, escudos como sellos con onda, nombre y franja inferior (con {llaves}), papel picado y destello; sale con las franjas al revés. Se quitan los hinchas, banderas, gritos y fuegos (vista-hinchas.ts eliminado; paletaEquipo pasa a vista-campeon.ts).
- 20261230-03: con más de un overlay abierto y relojes distintos (OBS + YoloBox, otra pestaña), la formación 3D quedaba en blanco en AL AIRE con el botón en verde. Ahora el panel usa un solo overlay de referencia mientras siga avisando (notarObs; cambia si calla 20 s) y solo acepta de él las demoras de partida; el estadio corre con el cronómetro de la página (performance.now) y mira el reloj solo al partir. Prueba en test_a3d_pantallas.
- 20261231-01: tres audios nuevos. Ambiente «Sale León» (`efectos/ambiente-sale-leon.mp3`, vuelta de 3 a 122,064 s, -18 LUFS; ambientes de a 4 por fila), efecto «Pirotecnia real» (`efectos/pirotecnia-real.mp3`, 18 s, solo audio, grabaciones CC0 de Freesound; el gol sigue con la de video) y tema «Cortina CDF» en Comienzo (`musica/cortina-cdf.mp3`, ya empalmado: sin MUS_XF). Un efecto solo de audio oculta el video del anterior. Los audios fueron preparados desde grabaciones que entregó el usuario.
- 20270101-01: memoria en el celular (Safari del iPhone se recargaba al encender la tanda de Entretiempo con un ambiente o efecto activo). Las vistas previas en el celular van con `&liviano`: los bloques de video muestran un cartel (🎬 nombre) y el efecto no carga su video (`TND_MEDIA.sinVideo`); solo una vista abierta a la vez. "Escuchar aquí" en el celular: audio a 24 kHz, un solo tema de reserva decodificado y el efecto se suelta al terminar (`liviano` en el motor). Medido: con vistas abiertas 541 → 391 MB; con Escuchar aquí 452 → 342 MB. Computador sin cambios.
- 20270101-02: registro del panel (caja negra, `src/ui/panel/registro.svelte.ts`). Anota en el equipo (localStorage `pva2_reg`, últimas 3.000 líneas) la apertura (versión, pantalla, navegador), cada toque, los cambios de tanda/ambiente/efecto/música/gráficos/vistas/audio, una señal cada 30 s, errores, pantalla, red y cierres. La señal cada 2 s (`pva2_reg_vivo`) deja ver al abrir si la vez anterior se cortó sola: "⚠ REINICIO INESPERADO". Sistema → Versión: Descargar (archivo .txt) y Borrar. Presupuesto del panel: 170 → 172 KB.
- 20270102-01: pestaña Formación (antes Comentarista, opción F2). `Formacion.svelte` con dos vistas (`ui.fmv`): Prepartido (Formaciones: plantel, once, suplentes, fotos, vista en pantalla; sale de Pre-Live → cada partido, con selector de partido `#fmPt` = `ui.partidoEdit`) y En vivo (cancha del comentarista + Goleadores). Goleadores: el mismo componente `Goles` con prefijo de id `f` (`#fgList1`…), mismo estado que En vivo, así ¡GOL! y lo escrito quedan sincronizados. Con la pestaña 'all' se ven las dos vistas. Textos de ayuda acortados para caber en 172 KB. Prueba nueva test_formacion.
