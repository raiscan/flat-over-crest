#!/bin/sh
# tools/game.sh drive|garage|night|rain|film args...   pictures from the game itself (its server must be up on PORT, default 5204) -> shots/twostep/
cd "$(dirname "$0")/../../.." || exit 1; . art/heavy.sh; P=${PORT:-5204}; W=$1; shift; S=${SHOTS:-shots/twostep}; mkdir -p "$S"
film() { heavy --cores 6 --mem 2500M --vram 3600M --est "${EST:-20s}" --label "twostep: game $W" -- taskset -c 0-5 bun "${FILM:-art/car_q/tools/film.ts}" --port "$P" --car twostep "$@" --out "$S/${NAME:-$W}"; }
VIEWS='[{"s":'${AT:-0.3}',"warm":3,"cam":"chase"},{"warm":0.5,"cam":"cockpit"},{"warm":0.5,"cam":"bonnet"},{"warm":0.5,"cam":[150,8,6.5,40,0.9,0]}]'
case $W in
  drive) film --stage "${STAGE:-glen-1}" --plan "$VIEWS" ;;
  night) film --stage "${STAGE:-fjell-2}" --plan "$VIEWS" ;;
  rain) film --stage "${STAGE:-glen-2}" --plan "$VIEWS" ;;
  garage) film --garage --plan '[{},{"cam":[148,9,7.5,34,0.95,0]},{"cam":[32,12,8,34,0.8,0.9]},{"cam":[180,4,6.5,34,1.0,0]}]' ;;
  film) film "$@" ;;
  *) sed -n 2p art/car_q/tools/game.sh; exit 2 ;;
esac
