#!/bin/sh
# Builds web/game.wasm and reports its size. Fails above the 50 KB gzip budget.
# Set BLOOD_CC / BLOOD_WASM_LD when clang 16+ and wasm-ld are not on PATH.
set -eu

root=$(cd "$(dirname "$0")/.." && pwd)
blood=${BLOOD:-blood}
budget=51200

cd "$root/engine"
"$blood" build sistole.root --target wasm32-unknown-unknown --emit cdylib --release --opt s -o "$root/web/game.wasm"

raw=$(wc -c < "$root/web/game.wasm")
gz=$(gzip -9 -n -c "$root/web/game.wasm" | wc -c)
echo "game.wasm: $raw bytes, $gz gzipped (budget $budget)"
[ "$gz" -le "$budget" ]
