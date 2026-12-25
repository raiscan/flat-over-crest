#!/bin/sh
# tools/build.sh dripper|errand [--quick] [--nolod]
V=$1; shift; cd "$(dirname "$0")/.." || exit 1; . ../heavy.sh; mkdir -p work/$V
heavy --cores ${CORES:-3} --mem 1100M --est ${EST:-90s} --label "vans: build $V" -- blender -b -t ${CORES:-3} --python-exit-code 1 --python common/build.py -- --van $V "$@" > work/$V/build.log 2>&1
