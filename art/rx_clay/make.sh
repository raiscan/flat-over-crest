#!/bin/sh
# make.sh <car>[:pose] [width] [views] [cell]    shape and clay pictures of one car, as shots/rx-clay/<car>/<view>.jpg; MID=-.17: the middle of the picture, for cars that are longer behind
cd "$(dirname "$0")/../.." || exit 1; . art/heavy.sh; C=${1%%:*}; P=${1#*:}; [ "$P" = "$1" ] && P=; S=$C${P:+_$P}; W=${2:-1400}; V=${3:-front34,side,rear34}; O=shots/rx-clay/$C; mkdir -p "$O" art/rx_clay/work
[ "$4" = keep ] || heavy --cores 2 --mem 2500M --est 1m --label "rx cars: $C, shape" -- python3 -B "art/rx_clay/$C.py" $4 2>&1 | grep -v "^agent-run"
heavy --cores 3 --mem 2G --est 1m --label "rx cars: $C, pictures" -- blender -b -t 3 --python-exit-code 1 --python art/shell/clay.py -- "art/rx_clay/work/$S" --w "$W" --views "$V" --mid "${MID:-0}" "rx_clay:$S" > "art/rx_clay/work/$S.log" 2>&1 || { tail -5 "art/rx_clay/work/$S.log"; exit 1; }
for v in $(echo "$V" | tr , ' '); do magick "art/rx_clay/work/${S}_$v.png" -quality 90 "$O/${P:+$P-}$v.jpg" && echo "$O/${P:+$P-}$v.jpg"; done
magick montage $(for v in $(echo "$V" | tr , ' '); do echo "$O/${P:+$P-}$v.jpg"; done) -tile 2x -geometry 900x+4+4 "art/rx_clay/work/sheet_$S.jpg"
