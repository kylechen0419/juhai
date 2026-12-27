#!/bin/bash
# bake.sh <workdir> <name...>  build + AO bake + pack, one machine after the other
cd "$(dirname "$0")"; W=$1; shift; mkdir -p "$W"
one() { n=$1; timeout 100 python3 hero.py "$W" $n --ao > "$W/$n.log" 2>&1 && python3 pack.py "$W/$n.glb" "$W/$n.json" ../assets/$n.json >> "$W/$n.log" 2>&1 && grep EXPORT "$W/$n.log" || { echo "FAIL $n"; tail -5 "$W/$n.log"; }; }
export -f one; export W; printf '%s\n' "$@" | xargs -P 2 -I{} bash -c 'one {}'      # two at a time
