#!/bin/sh
# tools/look.sh NAME "arguments of look.py" view...   quick pictures without a graphics card, three processes at most; sheet work/NAME.jpg      tools/look.sh a "--glb out/car.glb" front34 rear34 eye
cd "$(dirname "$0")/.." || exit 1; . ../heavy.sh; mkdir -p work; P=$1; OPT=$2; shift 2; export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1; python3 raw.py
cat > work/m_run.sh <<R
n=0; for v in $*; do echo \$v; done > work/m_views
for k in 0 1 2; do V=\$(awk "NR%3==\$k" work/m_views); [ -n "\$V" ] && blender -b -t 1 --python-exit-code 1 --python look.py -- $OPT --pre $P \$V > work/m_\$k.log 2>&1 & done; wait
R
heavy --cores 3 --mem "${MEM:-2500M}" --est "${EST:-15s}" --label "twostep: look $P" -- nice sh work/m_run.sh 2>&1 | grep "used peak"; grep -h "Error\|MISSING\|texels\|loaded" work/m_[012].log | sort | uniq | head
python3 tools/shape.py $P $* && mv out/$P.jpg work/
