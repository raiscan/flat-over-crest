#!/bin/sh
# tools/build.sh [arguments of build.py]   geometry with its levels of detail into out/
cd "$(dirname "$0")/.." || exit 1; . ../heavy.sh; mkdir -p work
heavy --cores "${CORES:-2}" --mem "${MEM:-704M}" --est "${EST:-25s}" --label "twostep: build" -- nice blender -b -t "${CORES:-2}" --python-exit-code 1 --python build.py -- "$@" > work/build.log 2>&1; r=$?; grep -v "^[a-z]*-run: \(if\|wait\)\| | INFO: \|^$\|^Blender" work/build.log | tail -${TAIL:-24}; exit $r
