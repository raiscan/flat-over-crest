#!/bin/sh
# All renders of out/renders from the present out/car.glb, as six short queue tickets instead of one long one, two at a time
# (the machine queue orders by expected run time; rebuild.sh does the same work in one go on a free machine).
cd "$(dirname "$0")"; . ../heavy.sh
R="blender -b -t 4 --python render_set.py -- --samples 128"
run() { id=$1; mem=$2; shift 2; heavy --cores 4 --mem "$mem" --vram 2700M --est 75s --label "car_c renders $id" -- sh -c "$*" > "work/ch_$id.log" 2>&1; echo "$id exit $?"; }
run 1 2800M "$R 01_front34 02_side 03_rear34 04_front" &
run 2 2800M "$R 05_rear 06_top34 07_wheel_close 08_headlamp_close" &
wait
run 3 2800M "$R 09_tail_close 10_cockpit 11_interior_side 16_engine" &
run 4 2800M "$R 12_low_front_gravel 15_chase 13_zebra 14_clay" &
wait
run 5 2800M "$R --colors sbg --suffix _sbg 01_front34 03_rear34 15_chase" &
run 6 2800M "$R --colors bgs --suffix _bgs 01_front34 03_rear34 15_chase" &
wait
