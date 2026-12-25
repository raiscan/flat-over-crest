#!/bin/sh
# tools/tests.sh   everything this car touches: types, shaders, tests, one file per process, three at a time; one line per file, the failures in full
cd "$(dirname "$0")/../../.." || exit 1; . art/heavy.sh; L=art/car_q/work/log/$$; mkdir -p $L
heavy --cores 6 --mem 1800M --est "${EST:-90s}" --label "twostep: tests" -- nice sh -c '
bunx tsc --noEmit -p . > '$L'/t_types.txt 2>&1 || echo "FAILED types" >> '$L'/t_types.txt; bun tools/shaders.ts > '$L'/t_shaders.txt 2>&1 || echo "FAILED shaders" >> '$L'/t_shaders.txt
ls ${T:-test/gfx/carparts.test.ts test/gfx/tyre.test.ts test/gfx/guest.test.ts test/gfx/loose.test.ts test/gfx/stickers.test.ts test/sim/*.test.ts test/shared/*.test.ts test/ui/*.test.ts test/game/*.test.ts test/privateer/*.test.ts test/audio/engines.test.ts} | xargs -P 4 -I{} sh -c "o='$L'/t_\$(echo {} | tr / _).txt; bun test {} > \$o 2>&1 && echo OK >> \$o || echo FAILED {} >> \$o"' 2>&1 | grep "used peak"
n=$(ls $L/t_* | wc -l); bad=$(grep -l "^FAILED" $L/t_*); echo "$n files, wrong: $(echo $bad | wc -w)"; for f in $bad; do echo "== $f"; grep -v "^(pass)\|^$" $f | cut -c1-300 | tail -${LINES_:-30}; done; [ -z "$bad" ]
