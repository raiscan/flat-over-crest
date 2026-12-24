# heavy --cores 4 --mem 3G --est 20s --label "..." -- command: goes through the job queue `agent-run` where a computer has one, else it simply runs
heavy() { if command -v agent-run >/dev/null 2>&1; then agent-run "$@"; return; fi; while [ "$1" != -- ]; do shift; done; shift; "$@"; }
