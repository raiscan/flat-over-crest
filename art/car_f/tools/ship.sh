#!/bin/sh
# complete set beside the old one, then swap
cd "$(dirname "$0")/.." || exit 1; A=../../assets/car; N=$A/dado.new; O=$A/dado.old
for f in car.glb car_lod1.glb car_lod2.glb car_proxy.glb car.json tex/materials.json tex/number.json tex/livery_mask.png; do [ -s out/$f ] || { echo "missing out/$f"; exit 1; }; done
rm -rf "$N" "$O"; mkdir -p "$N" && cp out/car.glb out/car_lod1.glb out/car_lod2.glb out/car_proxy.glb out/car.json "$N/" && cp -r out/tex "$N/tex" || exit 1
[ -d $A/dado ] && mv $A/dado "$O"; mv "$N" $A/dado && rm -rf "$O"; du -sb $A/dado
