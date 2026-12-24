#!/bin/sh
# tools/quick.sh name [parts] [cabin] [zebra] [tex] views...: a look within seconds, without the graphics card -> work/name.jpg (views: quick.py)
cd "$(dirname "$0")/.." || exit 1; C=../../cache/car_e; mkdir -p work
export MALLOC_ARENA_MAX=1 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
n=$1; shift; o=""; while :; do case $1 in parts|cabin|zebra|tex) o="$o $1"; shift;; *) break;; esac; done
case $o in *tex*) magick out/tex/livery_decals.webp -depth 8 rgba:$C/dec.rgba; for k in interior dash metal; do magick out/tex/${k}_col.webp -depth 8 rgb:$C/$k.rgb; done;; esac
blender -t 1 -b --python tools/cut.py > work/cut.log 2>&1
i=0; while [ $# -gt 0 ]; do v="$1 $2"; shift; [ $# -gt 0 ] && shift; i=$((i+1)); blender -t 1 -b --python panels_quick.py -- work/$n.$i.png $o $v > work/$n.$i.log 2>&1 & done; wait
grep -h "Error\|line \|total" work/$n.*.log | sort -u | head; magick work/$n.[1-9].png -append -quality 90 work/$n.jpg; rm -f work/$n.[1-9].png
