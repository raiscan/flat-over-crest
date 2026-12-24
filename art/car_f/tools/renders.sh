#!/bin/sh
# the fourteen pictures of out/renders from out/car.glb, in short jobs
cd "$(dirname "$0")/.." || exit 1; mkdir -p out/renders work; . ../heavy.sh
S=${SAMPLES:-96}; K=${SCALE:-1.0}
for set in "01_front34 02_side 03_rear34 04_front" "05_rear 06_top34 07_wheel_close 08_headlamp_close" "09_tail_close 10_cockpit 11_interior_side" "12_low_front_gravel 13_zebra 14_clay"; do
  heavy --cores 4 --mem 2000M --est 60s --vram 2800M --label "dado picture set" -- blender -b -t 4 --python render_set.py -- --scale $K --samples $S $set > work/renders.log 2>&1 || { tail -5 work/renders.log; exit 1; }
done
ls -la out/renders
