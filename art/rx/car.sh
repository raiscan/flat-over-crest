#!/bin/sh
# car.sh car_u biscuit    everything for one rallycross car: build, ship, weigh, clay of the finished model (art/<car>/work/glb.jpg), photographs in the game (shots/rx/<name>)
cd "$(dirname "$0")/../.." || exit 1; . art/heavy.sh; W=art/$1/work; mkdir -p "$W"; export LANE=${LANE---first}
TAIL=30 sh art/shell/make.sh "$1" ship > "$W/make.log" 2>&1; [ -f "assets/car/$2/car.glb" ] || { tail -20 "$W/make.log"; exit 1; }
bun art/rx/weigh.ts "$2" >> "$W/make.log" 2>&1
heavy ${LANE} --cores 3 --mem 1500M --est 20s --label "$2: clay of the model" -- blender -b -t 3 --python art/shell/clay.py -- "$W/glb" --w 1200 --far "${FAR:-7.5}" --up "${UP:-0}" ${CREW} --views front34,rear34 "$2" > "$W/glb.log" 2>&1; magick "$W/glb_front34.png" "$W/glb_rear34.png" -append -quality 90 "$W/glb.jpg"
sh art/rx/photo.sh "$2" > "$W/photo.log" 2>&1
grep "WRONG\|RESULT\|^LOD0\|^skin\|kB\|MB" "$W/make.log"; grep "MISSING\|EXTRA\|UNLISTED\|rror" "$W/build.log"; tail -2 "$W/photo.log"
