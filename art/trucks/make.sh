#!/bin/sh
# make.sh <truck>[,<truck>...] [width] [views] [more words for look.py]    shapes and pictures in one turn of the queue: shots/trucks/<truck>/<view>.jpg
#   sh art/trucks/make.sh leek                      side and front34
#   sh art/trucks/make.sh leek 900 side,rear34      small, for a quick look
#   KEEP=1 sh art/trucks/make.sh leek 1600 side --rider      do not build the shape again; with somebody at the wheel
cd "$(dirname "$0")/../.." || exit 1; W=art/trucks/work; mkdir -p "$W"
if [ "$1" != --now ]; then . art/heavy.sh; heavy --cores 6 --mem 3G --est 1m --label "trucks: $1" -- sh art/trucks/make.sh --now "$@"; exit; fi
shift; B=$(echo "$1" | tr , ' '); w=${2:-1600}; v=${3:-side,front34}; [ $# -gt 3 ] && shift 3 || shift $#
for b in $B; do [ -n "$KEEP" ] || python3 -B "art/trucks/$b.py" || exit 1; done
blender -b -t 6 --python-exit-code 1 --python art/trucks/look.py -- "$W" $B --w "$w" --views "$v" "$@" > "$W/look.log" 2>&1 || { grep -v '^Fra' "$W/look.log" | tail -12; exit 1; }
for b in $B; do mkdir -p "shots/trucks/$b"; for p in "$W/$b"-*.png; do o=${p##*/$b-}; magick "$p" -quality 92 "shots/trucks/$b/${o%.png}.jpg" && rm "$p" && echo "shots/trucks/$b/${o%.png}.jpg"; done; done
