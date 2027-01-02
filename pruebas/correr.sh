#!/bin/bash
# Corre todas las pruebas contra esta carpeta (compila primero). Uso: bash pruebas/correr.sh [prueba ...]
cd "$(dirname "$0")/.."; R=$(pwd)
node herramientas/compilar.mjs || exit 1
cp logos/quillota.png /tmp/test_logo.png   # imagen de prueba para las subidas (test_tanda, test_tanda_video, test_etapas)
pkill -f "http.server 876" 2>/dev/null; pkill -f "rangeserver.py" 2>/dev/null; sleep 1
setsid nohup python3 "$R/pruebas/rangeserver.py" "$R" 8766 </dev/null >/dev/null 2>&1 &
setsid nohup python3 "$R/pruebas/rangeserver.py" "$R" 8767 </dev/null >/dev/null 2>&1 &
disown -a
sleep 2
T=${@:-test_all test_ui test_bug test_extra test_champ test_labels test_holo test_lineup test_alineacion3d test_a3d_pantallas test_p3d test_pens test_persist test_players test_swap test_tanda test_tanda_perfiles test_tanda_video test_tanda_tiempo test_tanda_orden test_musica_int test_dos_servidores test_tanda_videos test_tanda_fixes test_prepartido test_tanda_revision test_ajustes3 test_once test_latencia test_ts test_etapas test_red4g test_svelte test_logos test_disenos test_seguridad test_guardado test_video_retoma test_mqtt_real test_intrusos test_privado test_partidos test_contenedores test_tandas test_nube test_fotos_nube test_lower test_personas test_comentarista test_formacion test_efectos test_ambiente test_vivo2 test_carga test_cuenta test_tanda_sync test_himno test_tanda_obs test_tanda_caliente test_movil test_entrada}
cd pruebas; tot=0; fal=0; t0=$(date +%s)
# En paralelo (PARALELO=n, por omisión 2). Las pruebas que miden tiempos reales (música, latencia, red) van solas al final,
# así la carga del computador no las altera. Cada prueba tiene su propio MQTT simulado: no se pisan entre sí.
P=${PARALELO:-2}
SOLAS=" test_musica_int test_efectos test_ambiente test_latencia test_red4g test_dos_servidores test_holo test_mqtt_real test_alineacion3d test_a3d_pantallas "
correr1() { [ -f "$1.py" ] && timeout 900 python3 "$1.py" > "/tmp/ts_$1.txt" 2>&1; return 0; }
export -f correr1
PAR=""; SER=""
for t in $T; do case "$SOLAS" in *" $t "*) SER="$SER $t";; *) PAR="$PAR $t";; esac; done
[ -n "$PAR" ] && printf '%s\n' $PAR | xargs -P "$P" -I{} bash -c 'correr1 {}'
for t in $SER; do correr1 "$t"; done
# REINTENTAR=1 (en GitHub): una prueba que falla se corre una vez más, sola, para descartar un tropiezo de tiempos
if [ -n "$REINTENTAR" ]; then
  for t in $T; do
    [ -f $t.py ] || continue
    if grep -qE "^(FALLA|❌)|Traceback" /tmp/ts_$t.txt; then echo "Reintento: $t"; cp /tmp/ts_$t.txt /tmp/ts_$t.primera.txt; correr1 "$t"; fi
  done
fi
for t in $T; do
  [ -f $t.py ] || continue
  ok=$(grep -cE "^(OK|✅)" /tmp/ts_$t.txt); bad=$(grep -cE "^(FALLA|❌)" /tmp/ts_$t.txt); tb=$(grep -c Traceback /tmp/ts_$t.txt)
  [ "$ok" -eq 0 ] && ! grep -q "^AVISO" /tmp/ts_$t.txt && bad=$((bad+1))   # no llegó a probar nada (se cortó o no corrió): cuenta como falla
  tot=$((tot+ok)); fal=$((fal+bad+tb)); echo "$t ok=$ok falla=$bad tb=$tb"
done
echo "TOTAL ok=$tot fallas=$fal · $(( ($(date +%s) - t0) / 60 )) min"
[ "$fal" -eq 0 ] || { for t in $T; do [ -f /tmp/ts_$t.txt ] && grep -HE "^(FALLA|❌)|Traceback" /tmp/ts_$t.txt; done | head -30; exit 1; }
