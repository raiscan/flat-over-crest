#!/bin/sh
# tools/l.sh "label" args...   one-thread look through the queue
cd "$(dirname "$0")/.." || exit 1; L=$1; shift
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
python3 raw.py || exit 1
. ../heavy.sh; heavy --cores 1 --mem "${MEM:-800M}" --est "${EST:-25s}" --label "bull: $L" -- nice blender -b -t 1 --python-exit-code 1 --python look.py -- "$@"
