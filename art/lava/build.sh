#!/bin/sh
# Everything the volcanic island has of its own, from numbers and from three CC0 photographs (python art/ground/fetch.py lava ground sky).
# Run from the project's root: PY=<python with numpy, OpenCV and PIL> sh art/lava/build.sh <empty folder> [step ...]
set -e
SCRATCH=$1; shift; export PYTHONDONTWRITEBYTECODE=1; PY=${PY:-python3}
for step in ${@:-crust skins models things bed photos}; do
  case $step in
    crust) $PY art/lava/crust.py assets/lava ;;
    skins | models | things) $PY art/lava/$step.py ;;
    bed) $PY art/lava/bed.py "$SCRATCH" ;;
    photos) mkdir -p art/ground/renders; $PY art/ground/build_maps.py lava ;;
  esac
done
