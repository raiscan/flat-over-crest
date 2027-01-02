#!/bin/sh
# rebuild.sh: textures, car, checks and the copy into assets/car/fubuki, all in one go (about a minute)
cd "$(dirname "$0")" || exit 1
python3 textures.py || exit 1
CORES=3 sh bg.sh "fubuki build" 750M "" 44s -- blender -b -t 4 --python-exit-code 1 --python art/car_h/build.py || exit 1
sh ship.sh && bun ../tuck.ts fubuki
