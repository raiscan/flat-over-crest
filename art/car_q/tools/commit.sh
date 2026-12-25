#!/bin/sh
# tools/commit.sh "message" "tests ..."   types, shaders and these tests; only if all are well, everything of this car is committed
cd "$(dirname "$0")/../../.." || exit 1; [ "$(git branch --show-current)" = car-twostep ] || { echo "wrong branch"; exit 1; }
T="$2" LINES_=20 sh art/car_q/tools/tests.sh && git add -A src test art/car_q assets/car/twostep assets/ui docs && git commit -q -m "$1

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>" && git log --oneline -1 && git status --short | head
