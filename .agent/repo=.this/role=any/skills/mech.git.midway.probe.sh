#!/usr/bin/env bash
######################################################################
# .what = which file tells that git is midway through a rebase, a merge,
#         a cherry-pick, a revert, or a bisect, in a worktree too
# .why  = an init on such a checkout is no one's word that a role was
#         taken out, so it must be able to ask, with no git process
#
# usage:
#   rhx mech.git.midway.probe
#
# guarantee:
#   - works in a repo of its own, in a temp dir that it removes
######################################################################
set -euo pipefail

BASE="$(mktemp -d)"
trap 'rm -rf "$BASE"' EXIT
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_SYSTEM=/dev/null GIT_EDITOR=true
export GIT_AUTHOR_NAME=probe GIT_AUTHOR_EMAIL=probe@example.com
export GIT_COMMITTER_NAME=probe GIT_COMMITTER_EMAIL=probe@example.com

g() { git -C "$TREE" "$@" >/dev/null 2>&1; }

# the marks there now, by name, in this worktree's own git dir
marks() {
  local dir found=""
  dir="$(git -C "$TREE" rev-parse --absolute-git-dir)"
  for name in rebase-merge rebase-apply MERGE_HEAD CHERRY_PICK_HEAD REVERT_HEAD BISECT_LOG; do
    [[ -e "$dir/$name" ]] && found="$found $name"
  done
  echo "${found:- none}"
}

# a repo with one file that two branches changed, each its own way
TREE="$BASE/main"
mkdir "$TREE"
g init -b main
echo one >"$TREE/file" && g add file && g commit -m c1
g branch side
echo two >"$TREE/file" && g commit -am c2
echo three >"$TREE/file" && g commit -am c3
git -C "$TREE" worktree add "$BASE/tree" side >/dev/null 2>&1

echo "🔭 mech.git.midway.probe"
echo "   ├─ $(git --version)"
TREE="$BASE/tree"
echo other >"$TREE/file" && g commit -am s1
echo other2 >"$TREE/file" && g commit -am s2
echo "   ├─ in a linked worktree"
echo "   │  ├─ at rest →$(marks)"
g rebase main || true
echo "   │  ├─ a rebase, at a conflict →$(marks)"
g rebase --abort
echo "   │  ├─ that rebase aborted →$(marks)"
g rebase --apply main || true
echo "   │  ├─ a rebase --apply, at a conflict →$(marks)"
g rebase --abort
g rebase --exec false main~2 || true
echo "   │  ├─ a rebase, at a step that failed →$(marks)"
g rebase --abort || true
g merge main || true
echo "   │  ├─ a merge, at a conflict →$(marks)"
g merge --abort
g cherry-pick main || true
echo "   │  ├─ a cherry-pick, at a conflict →$(marks)"
g cherry-pick --abort
g revert HEAD~1 --no-edit || true
echo "   │  ├─ a revert, at a conflict →$(marks)"
g revert --abort || true
g bisect start HEAD HEAD~2
echo "   │  ├─ a bisect →$(marks)"
TREE="$BASE/main"
echo "   │  └─ the main checkout, meanwhile →$(marks)"
TREE="$BASE/tree"
g bisect reset
g checkout --detach HEAD~1
echo "   └─ a plain checkout of an older commit →$(marks)"
