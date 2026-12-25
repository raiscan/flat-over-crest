#!/bin/sh
# tools/build.sh [-- arguments of build.py]   geometry with its levels of detail into out/
cd "$(dirname "$0")/.." || exit 1; . ../heavy.sh; mkdir -p work
heavy --cores "${CORES:-1}" --mem "${MEM:-950M}" --est "${EST:-45s}" --label "bull: build" -- nice blender -b -t "${CORES:-1}" --python-exit-code 1 --python build.py -- "$@" > work/build.log 2>&1; r=$?; grep -v "^agent-run: \(if\|wait\)\| | INFO: \|^$\|^Blender" work/build.log | tail -${TAIL:-24}; exit $r
