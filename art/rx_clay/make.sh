#!/bin/sh
# make.sh <car>[:pose] [width] [views] [cell] ...    shape and clay pictures, as shots/rx-clay/<car>/<view>.jpg, in one turn of the queue; four more words for each further car of the same turn
#   cell: how fine the net is; keep: the shape is built already. MID=-.17: the middle of the picture, for cars that are longer behind
cd "$(dirname "$0")/../.." || exit 1; W=art/rx_clay/work; mkdir -p "$W"
one() {
	C=${1%%:*}; P=${1#*:}; [ "$P" = "$1" ] && P=; S=$C${P:+_$P}; O=shots/rx-clay/$C; mkdir -p "$O"
	[ "$4" = keep ] || python3 -B "art/rx_clay/$C.py" $4 || return 1
	case $C in ladybird|flatpack|cabbage) m=-.12; f=0; u=0;; moonster) m=-.04; f=17; u=.72;; *) m=0; f=0; u=0;; esac      # the truck does not fit into the picture of the others: farther away, and higher
	blender -b -t 3 --python-exit-code 1 --python art/shell/clay.py -- "$W/$S" --w "$2" --views "$3" --mid "${MID:-$m}" --far "${FAR:-$f}" --up "${UP:-$u}" "rx_clay:$S" > "$W/$S.log" 2>&1 || { tail -5 "$W/$S.log"; return 1; }
	J=; for v in $(echo "$3" | tr , ' '); do magick "$W/${S}_$v.png" -quality 90 "$O/${P:+$P-}$v.jpg"; J="$J $O/${P:+$P-}$v.jpg"; done; echo "$J"; magick montage $J -tile 2x -geometry 900x+4+4 "$W/sheet_$S.jpg"
}
if [ "$1" = --now ]; then shift; while [ -n "$1" ]; do one "$1" "${2:-1400}" "${3:-front34,side,rear34}" "$4"; [ $# -gt 4 ] || exit 0; shift 4; done; exit 0; fi
. art/heavy.sh; heavy --cores 3 --mem 2500M --est 2m --label "rx cars: $1" -- sh art/rx_clay/make.sh --now "$@"
