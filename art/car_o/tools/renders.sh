#!/bin/sh
# tools/renders.sh dripper|errand view …   pictures in out/<van>/renders from car.glb, in short jobs; SAMPLES, SCALE, COLORS in the environment
# FOC_CACHE: folder with the CC0 pictures named in SOURCES.md (default ../../cache/car_a)
V=$1; shift; cd "$(dirname "$0")/.." || exit 1; . ../heavy.sh; mkdir -p out/$V/renders work/$V
S=${SAMPLES:-96}; K=${SCALE:-1.0}
for v in "$@"; do
  heavy --cores 4 --mem 2200M --vram 2900M --est ${EST:-60s} --label "vans: picture of $V" -- blender -b -t 4 --python-exit-code 1 --python common/render_set.py -- --van $V --scale $K --samples $S ${COLORS:+--colors $COLORS} $v > work/$V/renders.log 2>&1 || { tail -5 work/$V/renders.log; exit 1; }
done
