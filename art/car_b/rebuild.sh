#!/usr/bin/env bash
cd "$(dirname "$0")/../.." || exit 1; . art/heavy.sh
set -euo pipefail
export PYTHONDONTWRITEBYTECODE=1

mkdir -p cache/car_b
publish_release=false
if [[ -z ${CORRAN_OUTPUT:-} ]]; then
    CORRAN_OUTPUT=$(mktemp -d "$PWD/cache/car_b/rebuild-XXXXXXXX")
    publish_release=true
fi
export CORRAN_OUTPUT
fetch() {
    local url="$1"
    local dest="$2"
    if [[ ! -s "$dest" ]]; then
        curl --fail --silent --show-error --location --max-time 60 \
            --user-agent 'asset-fetch/1.0' "$url" -o "$dest.part"
        mv -- "$dest.part" "$dest"
    fi
}

fetch 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/spruit_sunrise_2k.hdr' \
    cache/car_b/spruit_sunrise_2k.hdr
fetch 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/forest_slope_2k.hdr' \
    cache/car_b/forest_slope_2k.hdr
for kind in diff nor_gl rough; do
    file="gravel_road_${kind}_2k.jpg"
    fetch "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/gravel_road/$file" "cache/car_b/$file"
done

heavy --cores 4 --mem 3300M --vram 4G --est 4m --label 'Build and prove Corran Tarn' -- bash -e -c '
python3 art/car_b/textures.py
blender -b -t 4 --python-exit-code 1 -P art/car_b/build.py -- lods
blender -b -t 4 --python-exit-code 1 -P art/car_b/render.py
python3 art/car_b/verify.py
python3 art/car_b/report.py
'

if $publish_release; then
    python3 art/car_b/publish.py "$CORRAN_OUTPUT"
fi
