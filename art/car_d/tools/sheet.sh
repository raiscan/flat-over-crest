#!/bin/sh
# sheet.sh out.jpg cols width files...
o=$1; c=$2; w=$3; shift 3
magick montage "$@" -tile ${c}x -geometry ${w}x+4+4 -background '#222' "$o"
