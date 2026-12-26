#!/bin/sh
# all.sh    from the shapes that make.sh has built, everything in one light, at one scale: shots/rx-clay/all.jpg, the seven in a row, and moonster/biscuit.jpg, the big one beside the small one
cd "$(dirname "$0")/../.." || exit 1; W=art/rx_clay/work; C="blender -b -t 3 --python-exit-code 1 --python art/shell/clay.py --"
if [ "$1" != --now ]; then . art/heavy.sh; heavy --cores 3 --mem 4G --est 2m --label "rx cars: side by side" -- sh art/rx_clay/all.sh --now; exit; fi
$C "$W/all" --group --row --w 3200 --far 56 --up .45 --at 10.6,7.9,5.1,2.0,-1.5,-5.2,-9.3 --views front34 rx_clay:cricket rx_clay:biscuit rx_clay:turnip rx_clay:ladybird rx_clay:cabbage rx_clay:flatpack rx_clay:moonster > "$W/all.log" 2>&1 || { tail -5 "$W/all.log"; exit 1; }
magick "$W/all_front34.png" -gravity center -crop 100%x36%+0+0 +repage -quality 90 shots/rx-clay/all.jpg && echo shots/rx-clay/all.jpg
$C "$W/pair" --group --row --w 1400 --far 19 --up .72 --at 1.95,-1.35 --views front34 rx_clay:biscuit rx_clay:moonster > "$W/pair.log" 2>&1 || { tail -5 "$W/pair.log"; exit 1; }
magick "$W/pair_front34.png" -quality 90 shots/rx-clay/moonster/biscuit.jpg && echo shots/rx-clay/moonster/biscuit.jpg
