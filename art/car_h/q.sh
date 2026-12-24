#!/bin/sh
# q.sh NAME [clay|zebra] [views..]: light shape preview, one core.  PYTHON = a python with numpy (Blender's own will do)
cd "$(dirname "$0")" || exit 1; n=$1; shift; mkdir -p ../../cache/car_h
OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1 "${PYTHON:-python3}" quick.py "../../cache/car_h/$n.jpg" "$@"
