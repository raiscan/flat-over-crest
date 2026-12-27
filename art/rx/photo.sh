#!/bin/sh
# photo.sh biscuit [soggy-1] [cams]    the car in the garage and on a road of the real game: shots/rx/<car>/; one turn of the queue, a server of its own
cd "$(dirname "$0")/../.." || exit 1
if [ "$1" != --now ]; then . art/heavy.sh; heavy ${LANE} --cores 4 --mem 3G --est 2m --label "$1: photographs" -- sh art/rx/photo.sh --now "$@"; exit; fi
shift; PORT=5241; O=shots/rx/$1; mkdir -p "$O"; bun tools/dev.ts --port $PORT > "$O/server.log" 2>&1 & S=$!; sleep 3
bun tools/carphotos.ts --cars "$1" --port $PORT && magick "assets/ui/cars/$1.webp" -quality 92 "$O/garage.jpg"
bun tools/tour.ts --out "$O/road" --stages "${2:-soggy-1}" --at "${AT:-0.05,0.4}" --car "$1" --cam "${3:-chase,cockpit,bonnet}" --size 1600x900 --scale 1 --port $PORT
kill $S
