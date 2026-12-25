#!/bin/sh
cd "$(dirname "$0")/.." || exit 1; . ../heavy.sh; mkdir -p work
heavy --cores ${CORES:-3} --mem 900M --est ${EST:-60s} --label "bogey: build" -- blender -b -t ${CORES:-3} --python-exit-code 1 --python build.py -- "$@" > work/build.log 2>&1
