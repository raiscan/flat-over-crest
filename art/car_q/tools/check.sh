#!/bin/sh
# tools/check.sh   measures of out/car.glb -> work/check.log
cd "$(dirname "$0")/.." || exit 1; . ../heavy.sh; mkdir -p work
heavy --cores 1 --mem 700M --est 15s --label "twostep: check" -- nice blender -b -t 1 --python-exit-code 1 --python tools/check.py > work/check.log 2>&1; r=$?; grep -v "^[a-z]*-run: \(if\|wait\)\|INFO\|^$\|^Blender" work/check.log; exit $r
