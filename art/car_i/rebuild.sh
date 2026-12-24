#!/usr/bin/env bash
# Makes the whole car again: pictures, models, check, copy into assets/car/oni. Needs Blender 5 and Python with Pillow.
cd "$(dirname "$0")/../.." || exit 1; . art/heavy.sh
set -euo pipefail
export PYTHONDONTWRITEBYTECODE=1
O=art/car_i/out; A=assets/car/oni; mkdir -p "$O/tex" "$A/tex"
python3 art/car_i/textures.py
heavy --cores 3 --mem 800M --est 40s --label "oni: build" -- blender -b -t 4 --python-exit-code 1 --python art/car_i/build.py
"${AUDIT_PYTHON:-python3}" art/car_i/audit.py                      # needs numpy
cp "$O"/car.glb "$O"/car_lod1.glb "$O"/car_lod2.glb "$O"/car_proxy.glb "$O"/car.json "$A/"
cp "$O"/tex/* "$A/tex/"
du -sb "$A"
