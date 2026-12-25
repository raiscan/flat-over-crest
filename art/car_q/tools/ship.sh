#!/bin/sh
# complete set beside the old one, then swap
cd "$(dirname "$0")/.." || exit 1; A=../../assets/car; N=$A/twostep.new; O=$A/twostep.old
for f in car.glb car_lod1.glb car_lod2.glb car_proxy.glb car.json tex/materials.json tex/number.json tex/livery_mask.png tex/livery_decals.webp tex/digits.png tex/mesh_col.png; do [ -s out/$f ] || { echo "missing out/$f"; exit 1; }; done
bun tools/load.ts > work/load.log || { echo 'not shipped: see work/load.log'; exit 1; }
rm -rf "$N" "$O"; mkdir "$N" && cp out/car.glb out/car_lod1.glb out/car_lod2.glb out/car_proxy.glb out/car.json "$N/" && cp -r out/tex "$N/tex" || exit 1
[ -d $A/twostep ] && mv $A/twostep "$O"; mv "$N" $A/twostep && rm -rf "$O"; du -sb $A/twostep
