#!/bin/sh

set -eu

script_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)

if [ "${1:-}" = "--pack" ]; then
    exec node "$script_dir/../scripts/manage-pob.mjs" pack
fi
lock_file=${1:-"$script_dir/pob.lock"}
. "$lock_file"

cache_dir="$script_dir/.cache"
pob_dir="$cache_dir/$POB_COMMIT"

if [ ! -d "$pob_dir" ]; then
    mkdir -p "$cache_dir"
    temp=$(mktemp -d "$cache_dir/fetch.XXXXXXXX")
    trap 'rm -rf "$temp"' EXIT
    trap 'exit 1' INT TERM
    git clone --filter=blob:none --no-checkout --depth 1 --branch "$POB_TAG" "$POB_REPOSITORY" "$temp/source"
    git -C "$temp/source" sparse-checkout set --no-cone --stdin <<'PATHS'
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
    git -C "$temp/source" checkout --detach "$POB_TAG"
    test "$(git -C "$temp/source" rev-parse HEAD)" = "$POB_COMMIT"
    mv "$temp/source" "$pob_dir"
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
