#!/bin/sh

set -eu

script_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)

. "$script_dir/pob.lock"

cache_dir="$script_dir/.cache"
if [ "${1:-}" = "--pack" ]; then
    cache_dir=$(mktemp -d "${TMPDIR:-/tmp}/poe-lens-pack.XXXXXXXX")
    trap 'rm -rf "$cache_dir"' EXIT
    trap 'exit 1' INT TERM
fi
pob_dir="$cache_dir/PathOfBuilding"

if [ ! -d "$pob_dir" ]; then
    mkdir -p "$cache_dir"
    git clone --filter=blob:none --no-checkout --depth 1 --branch "$POB_TAG" "$POB_REPOSITORY" "$pob_dir"
    git -C "$pob_dir" sparse-checkout set --no-cone --stdin <<'PATHS'
/LICENSE.md
/manifest.xml
/runtime/lua/
/src/
!/src/Data/TimelessJewelData/*
/src/Data/TimelessJewelData/*.lua
!/src/TreeData/*/*
/src/TreeData/*/tree.lua
/src/TreeData/*/sprites.lua
/src/TreeData/3_19/Assets.lua
/src/TreeData/legion/tree-legion.lua
PATHS
    git -C "$pob_dir" checkout --detach "$POB_TAG"
fi

actual_commit=$(git -C "$pob_dir" rev-parse HEAD)
if [ "$actual_commit" != "$POB_COMMIT" ]; then
    printf '%s\n' "PoB checkout commit mismatch: expected $POB_COMMIT, got $actual_commit"
    exit 1
fi

for required_path in src/HeadlessWrapper.lua src/Launch.lua LICENSE.md; do
    if [ ! -f "$pob_dir/$required_path" ]; then
        printf '%s\n' "PoB checkout is missing required file: $required_path"
        exit 1
    fi
done

printf '%s\n' "PoB $POB_TAG is ready at $pob_dir"

if [ "${1:-}" = "--pack" ]; then
    node "$script_dir/../scripts/pack-pob.mjs" "$pob_dir"
fi
