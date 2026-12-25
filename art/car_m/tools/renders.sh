#!/bin/sh
# tools/renders.sh [group …]   the picture set of out/renders from out/car.glb, in short jobs; SAMPLES and SCALE in the environment
# FOC_CACHE: folder with the CC0 pictures named in SOURCES.md (default ../../cache/car_a)
cd "$(dirname "$0")/.." || exit 1; . ../heavy.sh; mkdir -p out/renders work
S=${SAMPLES:-96}; K=${SCALE:-1.0}; [ $# -gt 0 ] || set -- VIEWS
for v in "$@"; do
  heavy --cores 4 --mem 2200M --vram 2900M --est ${EST:-60s} --label "bogey: picture set" -- blender -b -t 4 --python-exit-code 1 --python render_set.py -- --scale $K --samples $S ${COLORS:+--colors $COLORS} $v > work/renders.log 2>&1 || { tail -5 work/renders.log; exit 1; }
done
ls -la out/renders
