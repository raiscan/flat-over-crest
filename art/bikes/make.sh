#!/bin/sh
# make.sh <bike>[,<bike>...] [width] [views] [more words for look.py]    shapes and pictures in one turn of the queue: shots/bikes/<bike>/<view>.jpg
#   sh art/bikes/make.sh billycan                      side and front34
#   sh art/bikes/make.sh billycan 900 side,rear34      small, for a quick look
#   KEEP=1 sh art/bikes/make.sh billycan 1600 side --rider      do not build the shape again; with somebody in the saddle
cd "$(dirname "$0")/../.." || exit 1; W=art/bikes/work; mkdir -p "$W"
if [ "$1" != --now ]; then . art/heavy.sh; heavy --cores 6 --mem 3G --est 1m --label "bikes: $1" -- sh art/bikes/make.sh --now "$@"; exit; fi
shift; B=$(echo "$1" | tr , ' '); w=${2:-1600}; v=${3:-side,front34}; [ $# -gt 3 ] && shift 3 || shift $#
for b in $B; do [ -n "$KEEP" ] || python3 -B "art/bikes/$b.py" || exit 1; done
blender -b -t 6 --python-exit-code 1 --python art/bikes/look.py -- "$W" $B --w "$w" --views "$v" "$@" > "$W/look.log" 2>&1 || { grep -v '^Fra' "$W/look.log" | tail -12; exit 1; }
for b in $B; do mkdir -p "shots/bikes/$b"; for p in "$W/$b"-*.png; do o=${p##*/$b-}; magick "$p" -quality 92 "shots/bikes/$b/${o%.png}.jpg" && rm "$p" && echo "shots/bikes/$b/${o%.png}.jpg"; done; done
