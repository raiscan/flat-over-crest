#!/bin/sh
# all.sh [width]    shots/rx-clay/all.jpg: all six in one light at one scale, from the shapes that make.sh has built
cd "$(dirname "$0")/../.." || exit 1; . art/heavy.sh; W=${1:-2800}
heavy --cores 3 --mem 3G --est 2m --label "rx cars: all six" -- blender -b -t 3 --python-exit-code 1 --python art/shell/clay.py -- art/rx_clay/work/all --group --w "$W" --far "${FAR:-34}" --gap "${GAP:-2.45}" --views "${V:-front34}" rx_clay:cricket rx_clay:biscuit rx_clay:turnip rx_clay:ladybird rx_clay:cabbage rx_clay:flatpack > art/rx_clay/work/all.log 2>&1 || { tail -5 art/rx_clay/work/all.log; exit 1; }
for v in $(echo "${V:-front34}" | tr , ' '); do magick "art/rx_clay/work/all_$v.png" -gravity center -crop 100%x"${CROP:-62}"%+0+0 +repage -quality 90 "art/rx_clay/work/all_$v.jpg"; done
cp art/rx_clay/work/all_front34.jpg shots/rx-clay/all.jpg
