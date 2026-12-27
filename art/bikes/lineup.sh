#!/bin/sh
# lineup.sh [--rider] [--colour] ...    from the shapes that make.sh has built: everything from the side at one scale, somebody beside it: shots/bikes/lineup[-rider][-colour].jpg
cd "$(dirname "$0")/../.." || exit 1; W=art/bikes/work/line; mkdir -p "$W" shots/bikes; A="billycan elbows lighthouse conker mousetrap teaspoon organetto settee carryon longweekend kettle daft"
if [ "$1" != --now ]; then . art/heavy.sh; heavy --cores 6 --mem 3G --est 2m --label "bikes: line-up" -- sh art/bikes/lineup.sh --now "$@"; exit; fi
shift; R=; C=; for a in "$@"; do case $a in --rider) R=-rider;; --colour) C=-colour;; esac; done
python3 -B art/bikes/person.py; look() { blender -b -t 6 --python-exit-code 1 --python art/bikes/look.py -- "$W" "$@" --views side --scale 290 --samples 32 > "$W/look.log" 2>&1 || { grep -v '^Fra' "$W/look.log" | tail -12; exit 1; }; }
[ -f "$W/person-side.png" ] || look person; look $A "$@"; python3 art/bikes/lineup.py "$W" "$R" "shots/bikes/lineup$R$C.jpg"
