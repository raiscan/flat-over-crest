#!/bin/sh
cd "$(dirname "$0")/.." || exit 1; . ../heavy.sh; mkdir -p work
# rs.sh name scale samples views...
n=$1; s=$2; m=$3; shift 3
heavy --cores 4 --mem 2G --vram 2900M --est 20s --label "dorata: render" -- blender -t 4 -b --python render_set.py -- --scale $s --samples $m --out work/$n "$@" > work/$n.log 2>&1
grep -i "Traceback\|Error" work/$n.log | grep -v CUEW | head
