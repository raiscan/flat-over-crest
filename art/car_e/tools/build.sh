#!/bin/sh
# tools/build.sh [options for build.py]: the car from the scripts, into out/ (about 25 s)
cd "$(dirname "$0")/.." || exit 1; . ../heavy.sh; mkdir -p work out/tex
heavy --cores 3 --mem 900M --est 25s --label "lama: build" -- blender -t 3 -b --python build.py -- "$@" > work/build.log 2>&1
grep -v "^\[\|INFO\|^$\|WARN\|^agent" work/build.log | tail -${T:-14}; grep -q "^proxy" work/build.log && ! grep "Traceback" work/build.log
