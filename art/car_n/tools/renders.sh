#!/bin/sh
# tools/renders.sh [view ...]   the studio pictures of out/renders from out/car.glb, one short job per picture; SAMPLES, SCALE and COLORS in the environment
# FOC_CACHE: folder with the CC0 pictures named in SOURCES.md (default ../../cache/car_a)
cd "$(dirname "$0")/.." || exit 1; . ../heavy.sh; mkdir -p out/renders work
[ $# -gt 0 ] || set -- 01_front34 02_side 03_rear34 04_front 05_rear 08_headlamp_close 09_tail_close 10_cockpit 20_dash 21_cat 24_seats 25_road 26_road_rear
for v in "$@"; do
  heavy --cores 4 --mem 2200M --vram 2900M --est "${EST:-40s}" --label "citizen: picture $v" -- nice blender -b -t 4 --python-exit-code 1 --python render_set.py -- --scale "${SCALE:-0.8}" --samples "${SAMPLES:-64}" ${COLORS:+--colors $COLORS} "$v" > work/renders.log 2>&1 || { tail -5 work/renders.log; exit 1; }
  echo "out/renders/$v.png"
done
