#!/bin/sh
# tools/checks.sh: the finished files (names, limits, normals), air round the tyres, nothing inside coming through the skin
cd "$(dirname "$0")/.." || exit 1
blender -t 1 -b --python tools/check.py -- out 1.09 0.73 2>&1 | grep -v "^Blender\|^$\|quit"
blender -t 1 -b work/car.blend --python tools/clear.py 2>&1 | grep "ARCH\|AIR\|SIZE\|PAINT\|Error"
blender -t 1 -b work/car.blend --python tools/pokes.py 2>&1 | grep "OUT\|Error" | cut -c1-240
