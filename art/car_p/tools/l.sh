#!/bin/sh
# tools/l.sh "label" args...   one-thread look through the queue, pictures in work/
cd "$(dirname "$0")/.." || exit 1; . ../heavy.sh; L=$1; shift; mkdir -p work
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
python3 raw.py || exit 1
heavy --cores 1 --mem "${MEM:-800M}" --est "${EST:-30s}" --label "teatime: $L" -- nice blender -b -t 1 --python-exit-code 1 --python look.py -- "$@" > work/look.log 2>&1; r=$?; grep -v "^agent-run: \(if\|wait\)\|INFO\|^$\|^Blender" work/look.log | tail -20; exit $r
