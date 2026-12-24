#!/bin/sh
# the picture set at 1920x1080 from the exported GLB, in small jobs so that others get their turn
cd "$(dirname "$0")/.." || exit 1; . ../heavy.sh; mkdir -p out/renders
one() { n=$1; shift; heavy --cores 4 --mem 2800M --vram 3G --est 2m --label "dorata: final renders" -- blender -t 4 -b --python render_set.py -- --samples 96 --out out/renders "$@" > work/final_$n.log 2>&1; }
one 1 01_front34 02_side 03_rear34 04_front 05_rear 06_top34 07_wheel_close 08_headlamp_close 09_tail_close &
one 2 10_cockpit 11_interior_side 12_low_front_gravel 15_chase 18_low_rear_gravel 16_engine 17_side_intake 13_zebra 14_clay &
wait; grep -h "Traceback\|Error" work/final_*.log | grep -v CUEW; ls out/renders | wc -l
