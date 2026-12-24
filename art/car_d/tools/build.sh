#!/bin/sh
cd "$(dirname "$0")/.." || exit 1; . ../heavy.sh; mkdir -p work
# build (args go to build.py)
heavy --cores 2 --mem 640M --est 25s --label "dorata: build" -- blender -t 3 -b --python build.py -- "$@" > work/build.log 2>&1
grep -v "^\[\|INFO\|^$\|WARN\|agent-run" work/build.log | tail -${T:-14}
