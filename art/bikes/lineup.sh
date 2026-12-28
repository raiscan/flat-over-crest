#!/bin/sh
# lineup.sh [--rider] [--colour] ...    from the shapes that make.sh has built, all from the side at one scale: shots/bikes/lineup[-rider][-colour].jpg the bikes and the Daft, trucks[...].jpg the five trucks beside two bikes
cd "$(dirname "$0")/../.." || exit 1; W=art/bikes/work/line; mkdir -p "$W" shots/bikes; . art/heavy.sh; R=; C=; for a in "$@"; do case $a in --rider) R=-rider;; --colour) C=-colour;; esac; done
look() { heavy --cores 6 --mem 3G --est 1m --label "bikes: line-up" -- blender -b -t 6 --python-exit-code 1 --python art/bikes/look.py -- "$W" "$@" --views side --scale 290 --samples 32 > "$W/look.log" 2>&1 || { grep -v '^Fra' "$W/look.log" | tail -12; exit 1; }; }
python3 -B art/bikes/person.py; look person; look billycan elbows lighthouse conker mousetrap teaspoon "$@"; look organetto settee carryon longweekend kettle fullenglish boilwash "$@"; look leek grandad millepiedi kitchensink daft "$@"
for s in bikes trucks; do n=$s; [ $s = bikes ] && n=lineup; python3 art/bikes/lineup.py "$W" "$R$C" "shots/bikes/$n$R$C.jpg" $s; done
