#!/bin/sh
# tools/game.sh drive|garage|horse|night|rain|film args...   pictures from the game itself (its server must be up on PORT, default 5206) -> shots/bull/
cd "$(dirname "$0")/../../.." || exit 1; . art/heavy.sh; P=${PORT:-5206}; W=$1; shift; mkdir -p shots/bull
film() { heavy --cores 4 --mem 2900M --vram 3950M --est "${EST:-30s}" --label "bull: game $W" -- bun art/car_l/tools/film.ts --port "$P" --car bull "$@" --out "shots/bull/$W"; }
VIEWS='[{"s":'${AT:-0.3}',"warm":3,"cam":"chase"},{"warm":0.5,"cam":"cockpit"},{"warm":0.5,"cam":"bonnet"},{"warm":0.5,"cam":[150,8,6.5,40,0.9,0]}]'
case $W in
  drive) film --stage "${STAGE:-glen-1}" --plan "$VIEWS" ;;
  night) film --stage "${STAGE:-fjell-2}" --plan "$VIEWS" ;;
  rain) film --stage "${STAGE:-glen-2}" --plan "$VIEWS" ;;
  garage) film --garage --plan '[{},{"cam":[148,9,7.5,34,0.95,0]},{"cam":[32,12,8,34,0.8,0.9]},{"cam":[180,4,6.5,34,1.0,0]}]' ;;
  horse) A='"cam":[58,10,6.4,40,0.75,2.3]'; B='"cam":[24,20,7.2,42,0.5,2.2]'; C='"cam":[-72,7,6.2,42,0.9,2.7]'
    film --stage "${STAGE:-glen-1}" --wide 4 --plan "[{\"still\":true,\"warm\":0.3,$A},{\"warm\":1.1,$A},{\"warm\":1.6,$A},{\"s\":${BEND:-0.2},\"warm\":3,\"until\":\"bend\",$B},{\"warm\":0.35,$B},{\"s\":${BUMP:-0.4},\"warm\":3,\"until\":\"hop\",\"most\":25,$C},{\"warm\":0.1,$C},{\"warm\":0.18,$C}]" ;;
  film) film "$@" ;;
  *) sed -n 2p art/car_l/tools/game.sh; exit 2 ;;
esac
