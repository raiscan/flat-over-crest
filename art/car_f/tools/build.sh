#!/bin/sh
cd "$(dirname "$0")/.." || exit 1; mkdir -p work out; . ../heavy.sh
heavy --cores 3 --mem 600M --est 45s --label "build dado" -- blender -b -t 3 --python build.py -- "$@" > work/build.log 2>&1
