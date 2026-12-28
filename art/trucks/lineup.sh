#!/bin/sh
# lineup.sh [--rider] [--colour]    the five trucks from the shapes that make.sh has built, from the side at one scale: shots/trucks/lineup[-rider][-colour].jpg
cd "$(dirname "$0")/../.." || exit 1; W=art/trucks/work/line; mkdir -p "$W" shots/trucks; . art/heavy.sh; R=; C=; for a in "$@"; do case $a in --rider) R=-rider;; --colour) C=-colour;; esac; done
python3 -B art/trucks/person.py
heavy --cores 6 --mem 3G --est 1m --label "trucks: line-up" -- blender -b -t 6 --python-exit-code 1 --python art/trucks/look.py -- "$W" person leek grandad millepiedi kitchensink daft "$@" --views side --scale 290 --samples 32 > "$W/look.log" 2>&1 || { grep -v '^Fra' "$W/look.log" | tail -12; exit 1; }
python3 art/trucks/lineup.py "$W" "$R$C" "shots/trucks/lineup$R$C.jpg"
