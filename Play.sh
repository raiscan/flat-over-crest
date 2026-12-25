#!/usr/bin/env bash
# The game in a window of its own.
cd "$(dirname "$(readlink -f "$0")")" || exit 1
PATH="$PATH:$HOME/.bun/bin"
if ! command -v bun >/dev/null; then
  echo "The program 'bun' is missing. It can be had at https://bun.sh"
else
  [ -e node_modules ] || bun install
  bun tools/window.ts "$@" && exit
fi
# started with a double click the window would close before anybody has read why it stopped
[ -t 0 ] && read -rp "Press Enter to close this window. "
