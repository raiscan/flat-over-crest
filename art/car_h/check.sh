#!/bin/sh
# check.sh out: checks the built car without Blender.  PYTHON = a python with numpy (Blender's own will do)
cd "$(dirname "$0")" && OMP_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1 "${PYTHON:-python3}" check.py "$@"
