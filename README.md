# Overlay de fútbol · PVA SPORT (versión TypeScript)

Marcador en vivo para OBS + panel de control, sincronizados por MQTT (3 servidores a la vez).
Estado del refactoring y estructura del código: [PLAN.md](PLAN.md).

## Uso
- **Panel:** `control.html` (en cualquier navegador, celular o tablet).
- **Overlay para OBS:** fuente de navegador 1920×1080 con el link que muestra el panel (`overlay.html?sala=CODIGO`).
- Esta versión guarda sus datos aparte de la versión original (prefijo `pva2_`) y usa su propia sala.
  Para traer tus equipos, planteles, tandas y logos: **Sistema → Respaldo → Importar datos de la versión actual** (copia; no modifica la original).

## Novedades respecto de la versión original
- 🔒 **Partido en curso:** al iniciar el cronómetro, Pre-partido (equipos, formaciones, holograma, textos, logos, colores) queda bloqueado para evitar cambios por error. El candado de la cabecera lo quita (con confirmación).
- 📚 **Biblioteca:** datos con `{llaves}` usables en cualquier texto (al escribir `{` aparece la lista), logos de equipos y de torneos, imágenes (botón 📚 en el editor de la tanda) y videos propios (se suben a este repositorio y OBS los descarga solo; bloque "Video de la Biblioteca").
- ⚽ **Partidos de la jornada** (Pre-partido): una fila por partido, cada una con su contenedor: Ajustes (tipo de torneo —de equipos o de asociaciones con ARFA—, asociación, local y visita del catálogo, minutos por tiempo, Extra Tiempo, Penales, y si lleva Formaciones, Holograma y Campeonato) más sus Equipos, Formaciones, Holograma, Textos y Colores. Una fila abierta a la vez (la que editas; puede no ser la activa). **＋ Crear partido** (en blanco) y **⇕** (expandir/contraer) en la barra. El **DEFAULT** no se borra. Solo un partido activo: el que usan el panel, OBS y la tanda; al activar otro, el actual guarda marcador, goles, tarjetas, reloj y penales. Si el activo no lleva formaciones, holograma o campeonato, sus botones desaparecen de "Durante el partido" y la tanda salta esos bloques (lo indica en cada bloque). Abreviaturas de hasta 12 letras (OBS las achica). Pasado el tiempo, el reloj se congela y corre el descuento +mm:ss solo, salvo que pongas uno a mano; los goles quedan como "45+2".
- 📺 **Una tanda por partido** (pestaña Tanda): una fila por partido con su tanda (perfiles Comienzo, Entretiempo y Final; Control, Editar bloques y General). La tanda nace con su partido (copia de la tanda DEFAULT; al duplicar, copia la de ese partido) y se borra con él; no se crean ni se borran por separado. Solo la del partido activo sale al aire (OBS usa esa); las demás se preparan y se revisan en la Pre-visualización. Si cambias de partido con la tanda al aire, se pide confirmación y se apaga. Los Datos (`{variables}`), Imágenes y Videos que usan las tandas se guardan en Biblioteca, el único lugar que guarda contenido; los bloques nombran las imágenes (`lib:id`) en vez de copiarlas.
- 🏟 **Formación en estadio 3D** (Formaciones → Vista en pantalla → Estadio 3D, con 9 cámaras): el once entra línea por línea con tarjetas; bajo las teclas al aire aparecen Pausar, Siguiente línea, Cierre con logo y las cortinas. Fotos por jugador en la misma sección.
- 🏟️ **Asociaciones y sus equipos** (Biblioteca → Logos): los equipos se agrupan por asociación (cada equipo apunta a la suya); un logo se guarda una sola vez y cambiarlo lo cambia en todos los partidos. Se pueden agregar sin imagen (se ven sus iniciales). Las salas reciben una vez el catálogo inicial (`datos/catalogo.json`: Asoc. Forestal, Asoc. Los Placeres y Asoc. Viña del Mar con sus equipos).
- 🛡️ **Logos separados:** la Biblioteca tiene dos grupos que se guardan y viajan por separado. **Logos de equipos**: solo equipos (nunca sirven como logo del torneo). **Logos de asociaciones y torneos**: el torneo hereda de aquí, y una asociación también puede ser logo de un equipo (Local / Visita), como ANFA Quillota y AFLP, salvo las marcadas **Solo campeonato** (ARFA lo es siempre). Cada equipo hereda su logo automáticamente si el nombre coincide, o lo eliges en Pre-partido → Partidos o Equipos. Cambiar la imagen en la biblioteca la actualiza en todas partes.
- ☀️ **Modo día:** pensado para pleno sol: fondo blanco, bordes gruesos y estados con color fuerte (verde = encendido/al aire, rojo = apagar/peligro, amarillo = previo/atención, gris punteado = apagado).
- 🎛 **Diseños del panel** (Sistema → Diseño del panel, se guarda en cada equipo): **Clásico** (pestañas), **Consola** (una pantalla tipo switcher de TV: teclas PREVIO/TOMAR, marcador y reloj gigantes, tanda y música a mano) y **Táctil** (celular: botones grandes, barra inferior, la tanda se lanza deslizando; opción "usar Táctil en pantallas angostas"). Todos hacen exactamente lo mismo que el Clásico y desde cualquiera se vuelve a los otros (Consola: "Cambiar diseño"; Táctil: Más → Sistema).
- 📱 **Celular liviano:** en celulares y tablets el panel no descarga ni decodifica la música (solo si activas "Escuchar aquí") y las vistas previas parten ocultas: así el teléfono no se queda sin memoria al encender la tanda.
- 📥 **Importar** los datos de la versión actual.
- 🌙/☀️ **Modo noche y día** del panel.
- 📶 **Redes 3G/4G:** avisos livianos (solo lo que cambió), música y videos listos de antemano, copias en el disco de OBS y medidor en Sistema → Conexión con OBS.

## Servidores
- **Públicos** (gratis, abiertos) y/o **privado** (EMQX, con usuario y clave): se elige en Sistema → Conexión con OBS. Después de cambiar, copiar de nuevo el link del overlay en OBS (lleva los servidores y, con el privado, el usuario de OBS).

## Desarrollo
- Código en `src/` (TypeScript) → se compila a `js/`. Cada página es **un solo archivo sellado**: `js/panel.js` = código común (`src/comun/`) + interfaz Svelte (`src/ui/`) + panel (`src/panel/`); `js/overlay.js` = común + gráficos Svelte (`src/ui-overlay/`) + overlay (`src/overlay/`). Todo corre dentro de una función: nada queda expuesto en `window` salvo lo publicado a propósito (`PVA_UI`, `MUS`…). Aparte, el cliente MQTT propio `src/mqtt/` → `js/mqtt.min.js`. Estilos en `estilos/` (se minifican a `css/`).
- Pruebas: la compilación genera también `js/panel.debug.js`, `js/overlay.debug.js` y `js/comun.debug.js` (iguales, más un puente que expone los nombres internos en `window`). No se publican; el servidor de pruebas (`pruebas/rangeserver.py`) los entrega en lugar de los normales, salvo a una página abierta con `&prod`.
- Tipos de bloque de la tanda: todo lo de cada tipo está en `src/comun/bloques-tanda.ts` (y su resumen en `src/ui/panel/tanda.svelte.ts`). Lo guardado en el navegador pasa siempre por `Almacen` (`src/comun/almacen.ts`).
- Medir peso y velocidad: `python3 herramientas/medir.py` (necesita un servidor MQTT local: `node herramientas/broker-local.cjs`).
- Primera vez: `npm install` y `npm install --prefix herramientas/revisar-svelte` (revisión de tipos de Svelte).
- `npm run compilar` · `npm run publicar` (arma `publicar/`) · `npm run revisar` · pruebas: `bash pruebas/correr.sh [prueba…]`
- Publicación automática con GitHub Actions al subir a `main` (Settings → Pages → Source: **GitHub Actions**), **solo si pasan todas las pruebas** (`.github/workflows/publicar.yml`: primero el trabajo `pruebas`, después `publicar`). Si una falla, queda publicada la versión anterior y el detalle está en la pestaña Actions (archivo `resultados-pruebas`).
- La compilación falla si una página pesa más que su presupuesto (`herramientas/presupuesto.json`, peso comprimido de JS + CSS).

## Agregar una función (lista de control)
Las tres compuertas automáticas son **tipos** (todo el código con revisión estricta), **peso** (presupuesto) y **pruebas** (toda la batería antes de publicar). Además:
1. **Dónde va el código**
   - Lo que se ve o se toca en el panel → componente Svelte en `src/ui/secciones/` (o `src/ui/componentes/` si se reutiliza). Las acciones que comparten varios diseños (Clásico, Consola, Táctil) van en `src/ui/panel/acciones.ts`.
   - Datos del partido o reglas que usan panel y overlay → `src/comun/` (modelo, tipos en `tipos.ts`). Todo lo de `src/comun` es global: nombres nuevos con prefijo claro para no chocar.
   - Lo que el overlay dibuja → `src/ui-overlay/` (Svelte) o la vista que corresponda en `src/overlay/`.
   - `src/panel/` (sincronización, respaldos, bloqueo) es el código más antiguo: tocarlo solo si la función cambia cómo se guardan o envían los datos.
2. **Datos nuevos**: agregarlos a `Estado` en `src/comun/tipos.ts` con valor por omisión en `withDefaults` (las salas antiguas no lo traen). Si el panel Svelte necesita algo de `src/panel`, pasa por el contrato `src/contrato-panel.d.ts` (`ContextoPanel`).
3. **Red**: no inventar temas MQTT nuevos si alcanza con `/state` o `/delta`. Si hace falta uno, agregarlo en `src/comun/conexion.ts` (validación de forma y tamaño incluida) y, si cambia lo que se ve, en `Conexion.CAMBIOS` (aviso de intrusos).
4. **Seguridad**: todo texto que llega a HTML pasa por `escHtml`, todo color por `colorSeguro` y toda imagen o video por `urlSegura`; nada de `{@html}` ni de servidores o sitios nuevos sin sumarlos a la CSP.
5. **Optimizado**: reemplazar en vez de sumar, borrar lo que quede sin uso, sin librerías pesadas. Si afecta carga o memoria, medir con `herramientas/medir.py` antes y después. Subir el presupuesto de peso solo a conciencia y anotarlo en `PLAN.md`.
6. **Pruebas**: una prueba nueva en `pruebas/` (copiar la forma de `test_intrusos.py`), sumarla a la lista de `pruebas/correr.sh` y correr toda la batería: `bash pruebas/correr.sh`.
7. **Versión**: subir `STATE_VERSION` (`src/comun/constantes.ts`), `?v=` en `control.html` y `overlay.html`, `sw.js` y `src/panel/base.ts`; anotar el cambio en `PLAN.md`.
