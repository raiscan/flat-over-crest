#!/bin/sh
# bg.sh LABEL MEM VRAM EST -- command..   one heavy job from the top of the project: prints its last lines, ends with its own exit code
cd "$(dirname "$0")/../.." || exit 1; . art/heavy.sh; mkdir -p cache/car_h
l=$1; m=$2; v=$3; e=$4; shift 5
log=cache/car_h/$(echo "$l" | tr ' ' '_').log
heavy --cores "${CORES:-4}" --mem "$m" ${v:+--vram "$v"} --est "$e" --label "$l" -- "$@" > "$log" 2>&1; r=$?
grep -v "^Fra\|Saved\|CUEW" "$log" | tail -30; echo "exit $r"; exit $r
