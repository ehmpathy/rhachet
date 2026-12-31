#!/usr/bin/env bash
######################################################################
# .what = which files that a linked role leads to can be written to
# .why  = the link step makes a source readonly only where it sits outside the
#         git root. this says, per linked role, where its source really is, and
#         how many of its files the owner may write
#
# usage:
#   rhx mech.link.modes.probe
#
# guarantee:
#   - reads modes and links alone; changes naught
######################################################################
set -euo pipefail

ROOT="$(git rev-parse --show-toplevel)"

echo "🔭 mech.link.modes.probe"
for kind in "$ROOT"/.agent/repo=*/role=*/skills "$ROOT"/.agent/repo=*/role=*/briefs; do
  [[ -e "$kind" ]] || continue
  case "$kind" in *"/repo=.this/"* | *"/repo=.mods/"*) continue ;; esac

  # where its files really sit, each link followed
  FILE_ANY="$(find -L "$kind" -type f -print -quit)"
  SOURCE="$(readlink -f "${FILE_ANY:-$kind}")"
  WHERE="outside the git root"
  [[ "$SOURCE" == "$ROOT"/* ]] && WHERE="within the git root"
  [[ "$SOURCE" == "$ROOT"/node_modules/* ]] && WHERE="within the git root, in node_modules"
  FILES="$(find -L "$kind" -type f | wc -l)"
  WRITABLE="$(find -L "$kind" -type f -perm -u+w | wc -l)"
  echo "   ├─ ${kind#"$ROOT"/.agent/} · $WHERE · $WRITABLE of $FILES can be written"
done
echo "   └─ done"
