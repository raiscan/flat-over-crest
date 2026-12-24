#!/bin/sh
# finals.sh 1..4: the fixed set of pictures at 1920x1080 in small batches; finals.sh shape: the shape sheet
here=$(dirname "$0")
case $1 in
 1) v="01_front34 02_side 03_rear34 04_front" ;;
 2) v="05_rear 06_top34 07_wheel_close 08_headlamp_close" ;;
 3) v="09_tail_close 10_cockpit 11_interior_side 12_low_front_gravel" ;;
 4) v="15_chase 17_wing 23_crew 13_zebra 14_clay" ;;
 shape) exec sh "$here/bg.sh" "fubuki clay" 1400M 2300M 26s -- blender -b -t 4 --python-exit-code 1 --python art/car_h/shape.py -- art/car_h/out/shape.jpg clay ;;
 *) echo "1..4 or shape"; exit 1 ;;
esac
exec sh "$here/bg.sh" "fubuki finals $1" 3200M 2600M 49s -- blender -b -t 4 --python-exit-code 1 --python art/car_h/render_set.py -- --samples 40 $v
