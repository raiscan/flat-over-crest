#!/bin/sh
# ship.sh: checks out/ and copies it to assets/car/fubuki in one go (each file is swapped in whole)
cd "$(dirname "$0")" || exit 1
sh check.sh out > work/check.txt || { cat work/check.txt; echo "not shipped"; exit 1; }
D=../../assets/car/fubuki; mkdir -p $D/tex
for f in car.glb car_lod1.glb car_lod2.glb car_proxy.glb car.json; do cp out/$f $D/.$f.new && mv $D/.$f.new $D/$f || exit 1; done
for f in out/tex/*; do b=$(basename $f); cp $f $D/tex/.$b.new && mv $D/tex/.$b.new $D/tex/$b || exit 1; done
grep "^car\|^body\|^tyre\|^air skin" work/check.txt | cut -c1-330; du -sh --apparent-size $D | cut -f1
