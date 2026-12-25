#!/bin/sh
# tools/ribbons.sh   lay the ribbons again and print the paint
cd "$(dirname "$0")/.." || exit 1; . ../heavy.sh
heavy --cores 1 --mem 2G --est 15s --label "twostep: ribbons" -- nice blender -b -t 1 --python-exit-code 1 --python ribbons.py > work/ribbons.log 2>&1 || { tail -20 work/ribbons.log; exit 1; }
grep "ribbon\|cross" work/ribbons.log; python3 textures.py number mask decals paint_nrm
