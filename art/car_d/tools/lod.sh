#!/bin/sh
cd "$(dirname "$0")/.." || exit 1; . ../heavy.sh; mkdir -p work
# lod.sh: the simpler models and the proxy, close to the distance at which the game shows them
for k in ${@:-lod1 lod2 proxy}; do
heavy --cores 3 --mem 1700M --vram 2800M --est 8s --label "dorata: lod" -- blender -t 3 -b --python render_set.py -- --glb out/car_$k.glb --scale .5 --samples 16 --out work/lod_$k cam:f$k:4.2,6.2,1.5:0,.1,.55:58:studio cam:r$k:-3.6,-5.6,1.7:0,-.2,.6:52:studio > work/lod_$k.log 2>&1 &
done; wait; grep -h "Traceback\|Error" work/lod_*.log | grep -v CUEW
