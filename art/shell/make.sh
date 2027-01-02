#!/bin/sh
# make.sh car_r [ship]    pictures, car, simpler models, shadow, checks of a car with a smooth skin; ship: and a copy in assets/car/<name>. LANE=--first goes to the front of the queue
cd "$(dirname "$0")/../.." || exit 1; . art/heavy.sh; C=art/$1; N=$(python3 -B -c "import sys; sys.path[:0] = ['$C']; import design; print(design.NAME)"); mkdir -p "$C/work" "$C/out/tex"; FOC_CAR="$(cd "$C" && (pwd -W 2>/dev/null || pwd))"; export FOC_CAR
python3 -B "$C/pictures.py" > "$C/work/pictures.log" 2>&1 || { tail -5 "$C/work/pictures.log"; exit 1; }
heavy ${LANE} --cores "${CORES:-3}" --mem "${MEM:-1500M}" --est "${EST:-2m}" --label "$N: build" -- blender -b -t "${CORES:-3}" --python-exit-code 1 --python art/car_p/build.py > "$C/work/build.log" 2>&1; r=$?; grep -v "^agent-run: \(if\|wait\)\| | INFO: \|^$\|^Blender" "$C/work/build.log" | grep -v " waits: " | tail -"${TAIL:-20}"; [ $r = 0 ] || exit $r
bun art/shell/load.ts "$1" || exit 1
heavy ${LANE} --cores 1 --mem 700M --est 20s --label "$N: check" -- blender -b -t 1 --python-exit-code 1 --python art/shell/check.py -- "$1" > "$C/work/check.log" 2>&1 || { tail -5 "$C/work/check.log"; exit 1; }
grep "^ok \|^WRONG\|^view\|^RESULT\|^all\|^      " "$C/work/check.log"
[ "$2" = ship ] || exit 0
A=assets/car/$N; rm -rf "$A.new" "$A.old"; mkdir -p "$A.new" && cp "$C"/out/car.glb "$C"/out/car_lod1.glb "$C"/out/car_lod2.glb "$C"/out/car_proxy.glb "$C"/out/car.json "$A.new/" && cp -r "$C/out/tex" "$A.new/tex" || exit 1
if [ -d "$A" ]; then mv "$A" "$A.old"; fi; mv "$A.new" "$A" && rm -rf "$A.old"; bun art/tuck.ts "$N" && du -sk "$A"
