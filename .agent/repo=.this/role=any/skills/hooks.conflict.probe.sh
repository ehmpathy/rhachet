#!/usr/bin/env bash
######################################################################
# .what = rebase two role-upgrade sides in a throwaway repo, once per merge
#         strategy, then read what git left in the generated hook files and
#         what the dispatcher does with them
#
# .why  = the red run of v2027_01_01.fix-hooks-survive-a-conflict: a measure,
#         not a read, of which cure keeps conflict marks out of a generated file
#
# usage:
#   rhx hooks.conflict.probe
#   rhx hooks.conflict.probe --upstream <ref|@worktree> --ours <ref|@worktree>
#   rhx hooks.conflict.probe --base main --strategy binary
#   rhx hooks.conflict.probe --help
#
# options:
#   --base      the fork point both sides share (default: main)
#   --upstream  the side the rebase lands onto (default: the head of pull 987)
#   --ours      the side the rebase replays (default: @worktree, this worktree's files on disk)
#   --strategy  none | union | binary | theirs-undefined | binary-upstream-only | binary-ours-only | all (default: all)
#   --dispatch  the ref whose bin/hooks.dispatch.sh runs (default: origin/main)
#
# note: the throwaway repo has no node_modules, so a rule that calls rhx exits 127. a 127 means
#       the dispatcher read the manifest and reached its rules; a refusal before the rules is 2
#
# guarantee:
#   - writes only under <repo>/.temp/hooks.conflict.probe.*/, each wiped first
#   - never touches this repo's index, branches, or tracked files
#   - the dispatcher it runs is bin/hooks.dispatch.sh as of --base
#   - names, per file, whether both sides changed it; a file one side left alone cannot conflict
#   - exit 0 = the probe ran (a red result is still exit 0) · 1 = malfunction · 2 = constraint
######################################################################
set -euo pipefail

# print usage
print_help() {
  sed -n '3,28p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
}

# parse args
BASE="main"
UPSTREAM="69efa564112cb7e27ab328b8210fb9da16911fbf"
OURS="@worktree"
STRATEGY="all"
DISPATCH_REF="origin/main"
while [[ $# -gt 0 ]]; do
  case "$1" in
    --base) BASE="$2"; shift 2 ;;
    --dispatch) DISPATCH_REF="$2"; shift 2 ;;
    --upstream) UPSTREAM="$2"; shift 2 ;;
    --ours) OURS="$2"; shift 2 ;;
    --strategy) STRATEGY="$2"; shift 2 ;;
    --help | -h) print_help; exit 0 ;;
    --skill | --repo | --role) shift 2 ;;
    *)
      echo "✋ ConstraintError: unknown arg '$1'" >&2
      echo "   └─ see: rhx hooks.conflict.probe --help" >&2
      exit 2
      ;;
  esac
done

# reject an unknown strategy
case "$STRATEGY" in
  none | union | binary | theirs-undefined | binary-upstream-only | binary-ours-only) STRATEGIES=("$STRATEGY") ;;
  all) STRATEGIES=(none union binary theirs-undefined binary-upstream-only binary-ours-only) ;;
  *)
    echo "✋ ConstraintError: unknown --strategy '$STRATEGY'" >&2
    echo "   └─ one of: none | union | binary | theirs-undefined | all" >&2
    exit 2
    ;;
esac

# require the tools the probe calls
for tool in git jq gh timeout; do
  command -v "$tool" >/dev/null || {
    echo "✋ ConstraintError: '$tool' is not on PATH" >&2
    exit 2
  }
done

# locate the repo and the work dir
REPO_ROOT="$(git rev-parse --show-toplevel)"
WORK="$REPO_ROOT/.temp/hooks.conflict.probe.sides"
MANIFEST=".agent/.actors/actor.via.repo=ambient/brain/.claude/hooks.dispatch.manifest"
SETTINGS=".agent/.actors/actor.via.repo=ambient/brain/.claude/settings.of.repo.json"
FILES=("$MANIFEST" "$SETTINGS" "package.json")
GLOB_MANIFEST=".agent/.actors/*/brain/.claude/hooks.dispatch.manifest"
GLOB_SETTINGS=".agent/.actors/*/brain/.claude/settings.of.repo.json"

# emit one side's content of a path; return 3 when that side lacks the file
get_side_content() {
  local side="$1" path="$2"
  if [[ "$side" == "@worktree" ]]; then
    [[ -f "$REPO_ROOT/$path" ]] || return 3
    cat -- "$REPO_ROOT/$path"
    return 0
  fi
  if git -C "$REPO_ROOT" rev-parse --verify -q "${side}^{commit}" >/dev/null; then
    git -C "$REPO_ROOT" cat-file -e "${side}:${path}" 2>/dev/null || return 3
    git -C "$REPO_ROOT" show "${side}:${path}"
    return 0
  fi
  gh api --method GET -H 'Accept: application/vnd.github.raw' \
    "repos/ehmpathy/rhachet/contents/${path}?ref=${side}" 2>/dev/null || return 3
}

# copy each side's files into the work dir; an absent file leaves no copy
rm -rf -- "$WORK"
mkdir -p "$WORK"
for side_name in base upstream ours; do
  case "$side_name" in
    base) side_ref="$BASE" ;;
    upstream) side_ref="$UPSTREAM" ;;
    ours) side_ref="$OURS" ;;
  esac
  for path in "${FILES[@]}"; do
    mkdir -p "$WORK/$side_name/$(dirname "$path")"
    if ! get_side_content "$side_ref" "$path" >"$WORK/$side_name/$path"; then
      rm -f -- "$WORK/$side_name/$path"
    fi
  done
done

# take the dispatcher that ships today
git -C "$REPO_ROOT" show "${DISPATCH_REF}:bin/hooks.dispatch.sh" >"$WORK/hooks.dispatch.sh" || {
  echo "💥 MalfunctionError: no bin/hooks.dispatch.sh at --dispatch '$DISPATCH_REF'" >&2
  exit 1
}

# say whether two side copies of a path differ; absent counts as a value
is_side_diff() {
  local a="$WORK/$1/$3" b="$WORK/$2/$3"
  [[ -f "$a" || -f "$b" ]] || return 1
  [[ -f "$a" && -f "$b" ]] || return 0
  ! cmp -s -- "$a" "$b"
}

# emit the header
echo "🐢 heres the wave..."
echo ""
echo "🐚 hooks.conflict.probe --base $BASE --upstream $UPSTREAM --ours $OURS --strategy $STRATEGY"
echo "   ├─ sides"
for path in "${FILES[@]}"; do
  up="no"; is_side_diff base upstream "$path" && up="yes"
  ou="no"; is_side_diff base ours "$path" && ou="yes"
  both="cannot conflict"; [[ "$up" == yes && "$ou" == yes ]] && both="may conflict"
  echo "   │  ├─ $path"
  echo "   │  │  └─ upstream changed = $up · ours changed = $ou · $both"
done
echo "   │"

# place one side's files into the throwaway repo; an absent file is removed
place_side() {
  local dir="$1" side_name="$2" path
  for path in "${FILES[@]}"; do
    if [[ -f "$WORK/$side_name/$path" ]]; then
      mkdir -p "$dir/$(dirname "$path")"
      cp -- "$WORK/$side_name/$path" "$dir/$path"
    else
      rm -f -- "$dir/$path"
    fi
  done
}

# run the dispatcher on one event; emit its exit code and first stderr line
run_dispatch() {
  local dir="$1" event="$2" payload="$3" code=0 err
  err="$(cd "$dir" && printf '%s' "$payload" | timeout 60 bash "$WORK/hooks.dispatch.sh" "$MANIFEST" "$event" 2>&1 >/dev/null)" || code=$?
  err="$(printf '%s\n' "$err" | grep -v '^[[:space:]]*$' | head -n 1)"
  echo "exit $code · ${err:-(no stderr)}"
}

# probe one strategy
probe_strategy() {
  local strategy="$1" dir="$REPO_ROOT/.temp/hooks.conflict.probe.$strategy"
  local -a g=(git -C "$dir" -c user.name=probe -c user.email=probe@example.com -c core.hooksPath=/dev/null -c commit.gpgsign=false)
  rm -rf -- "$dir"
  mkdir -p "$dir"
  "${g[@]}" init -q -b main

  # pick the attribute and the commit that carries it: base (both sides), or one side alone
  local attr="" attr_on="base"
  case "$strategy" in
    none) : ;;
    union) attr="merge=union" ;;
    binary) attr="-merge" ;;
    theirs-undefined) attr="merge=theirs" ;;
    binary-upstream-only) attr="-merge"; attr_on="upstream" ;;
    binary-ours-only) attr="-merge"; attr_on="ours" ;;
  esac
  write_attr() {
    [[ -n "$attr" && "$attr_on" == "$1" ]] || return 0
    printf '%s %s\n%s %s\n' "$GLOB_MANIFEST" "$attr" "$GLOB_SETTINGS" "$attr" >"$dir/.gitattributes"
  }

  # commit base, then upstream and ours as two branches off it
  write_attr base
  place_side "$dir" base
  "${g[@]}" add -A
  "${g[@]}" commit -q --allow-empty -m base
  "${g[@]}" checkout -q -b upstream
  write_attr upstream
  place_side "$dir" upstream
  "${g[@]}" add -A
  "${g[@]}" commit -q --allow-empty -m upstream
  "${g[@]}" checkout -q -b ours main
  write_attr ours
  place_side "$dir" ours
  "${g[@]}" add -A
  "${g[@]}" commit -q --allow-empty -m ours

  # rebase ours onto upstream
  local rebase_code=0
  "${g[@]}" rebase upstream >"$dir.rebase.log" 2>&1 || rebase_code=$?
  local unmerged
  unmerged="$("${g[@]}" diff --name-only --diff-filter=U | tr '\n' ' ')"

  echo "   ├─ strategy = $strategy"
  echo "   │  ├─ rebase exit = $rebase_code · unmerged = ${unmerged:-none}"
  local path marks parse dups
  for path in "${FILES[@]}"; do
    echo "   │  ├─ $path"
    if [[ ! -f "$dir/$path" ]]; then
      echo "   │  │  └─ absent"
      continue
    fi
    marks="$(grep -c -E '^(<<<<<<<|\|\|\|\|\|\|\||=======|>>>>>>>)' -- "$dir/$path" || true)"
    parse="n/a"
    [[ "$path" == *.json ]] && { jq empty -- "$dir/$path" 2>/dev/null && parse="parses" || parse="does not parse"; }
    dups="n/a"
    [[ "$path" == "$MANIFEST" ]] && dups="$(grep -v -E '^(#|[[:space:]]*$)' -- "$dir/$path" | sort | uniq -d | wc -l | tr -d ' ')"
    echo "   │  │  └─ marks = $marks · json = $parse · duplicate lines = $dups"
  done

  # run the dispatcher on the manifest git left
  echo "   │  └─ dispatch"
  echo "   │     ├─ Read = $(run_dispatch "$dir" PreToolUse '{"hook_event_name":"PreToolUse","tool_name":"Read","tool_input":{"file_path":"src/index.ts"}}')"
  echo "   │     ├─ Edit = $(run_dispatch "$dir" PreToolUse '{"hook_event_name":"PreToolUse","tool_name":"Edit","tool_input":{"file_path":"src/index.ts","old_string":"a","new_string":"b"}}')"
  echo "   │     ├─ Bash init = $(run_dispatch "$dir" PreToolUse '{"hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"npx rhx init --hooks"}}')"
  echo "   │     └─ Stop = $(run_dispatch "$dir" Stop '{"hook_event_name":"Stop","stop_hook_active":false}')"
  echo "   │"
}

for strategy in "${STRATEGIES[@]}"; do
  probe_strategy "$strategy"
done
echo "   └─ repos kept under .temp/hooks.conflict.probe.*; each rebase log beside its repo"
