#!/bin/sh
# game.sh name "query extra" views...
cd "$(dirname "$0")/../../.." || exit 1; . art/heavy.sh
mkdir -p shots/dorata; n=$1; shift
heavy --cores 3 --mem 1800M --vram 2700M --est 8s --label "dorata: look" -- bun tools/shot.ts --out shots/dorata/$n --size 1600x900 --scale 1 --car "140,0.4,0" --query "stage=glen-1&car=dorata" "$@" > art/car_d/work/game_$n.log 2>&1
tail -3 art/car_d/work/game_$n.log
