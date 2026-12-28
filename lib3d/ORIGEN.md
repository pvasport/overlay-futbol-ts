# Origen de lib3d (cadena de suministro, OWASP A03)

Copias de **three.js r160** (paquete npm `three@0.160.0`), verificadas el 2026-12-07 contra el paquete oficial.

| Archivo | Origen en el paquete | Cambios | SHA-256 |
|---|---|---|---|
| three.module.min.js | build/three.module.min.js | ninguno | 3e690ac7d180b0aadf0891bea39eec643e29e2d3e75c99b18689518665f69ba6 |
| GLTFLoader.js | examples/jsm/loaders/GLTFLoader.js | solo las rutas de `import` (líneas 67–68) | 95704824dd747f9c6c114931414a932575348dd4c496351f7639aa2afe3ec360 |
| BufferGeometryUtils.js | examples/jsm/utils/BufferGeometryUtils.js | solo la ruta de `import` (línea 12) | b724892ed90fe1bddddf8d23bd68d6975a738805f55c82fe488098a5d8040352 |

Propios del proyecto: `alineacion3d.js` y la carpeta `alineacion/` (logo de PVA Sport por capas), `player3d.js` (00bff3ad…) y `jugador.glb` (745644a7…, animaciones de Mixamo: Offensive Idle, Kick Up Soccerball, Receive Soccerball y Victory).

Para revisar: `npm pack three@0.160.0`, descomprimir y comparar con `sha256sum` / `diff`.
La prueba `pruebas/test_seguridad.py` comprueba estas sumas en cada batería.
