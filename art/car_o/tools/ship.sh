#!/bin/sh
# tools/ship.sh dripper|errand   complete set beside the old one, then swap
V=$1; cd "$(dirname "$0")/.." || exit 1; case $V in dripper|errand) ;; *) echo "which van?"; exit 1;; esac; A=../../assets/car; S=out/$V; N=$A/$V.new; O=$A/$V.old
for f in car.glb car_lod1.glb car_lod2.glb car_proxy.glb car.json tex/materials.json tex/number.json tex/livery_mask.png tex/livery_decals.webp tex/digits.png tex/paint_nrm.jpg tex/interior_col.webp tex/dash_col.webp; do [ -s $S/$f ] || { echo "missing $S/$f"; exit 1; }; done
mkdir -p $A; rm -rf "$N" "$O"; mkdir "$N" && cp $S/car.glb $S/car_lod1.glb $S/car_lod2.glb $S/car_proxy.glb $S/car.json "$N/" && cp -r $S/tex "$N/tex" || exit 1
[ -d $A/$V ] && mv $A/$V "$O"; mv "$N" $A/$V && rm -rf "$O"; du -sb $A/$V
