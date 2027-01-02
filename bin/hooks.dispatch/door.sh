#!/usr/bin/env bash
######################################################################
# .what = the cure door: the few calls a dispatcher that cannot load its guards still admits
#
# .why  = a dispatcher that cannot read its manifest refuses each call, and the cure it names
#         (`npx rhx init --hooks`) is a call too, so a clone had no way to run it. the door
#         admits the cure alone, and never a call that goes around a guard
#
# usage (sourced by hooks.dispatch.sh at each refusal; each arg is a named key=value):
#   __rhx_door_admits event=<event> payload=<payload>        # exit 0 = admit, 1 = refuse
#   __rhx_door_admits_cure event=<event> payload=<payload>   # exit 0 only for the init cure
#   __rhx_door_tell                                          # print the calls the door admits, to stderr
#
# guarantee:
#   - a pure read of the event payload: no file is written, no rule is run
#   - only a PreToolUse event opens it; every other event stays refused
#   - a Bash call is admitted only when its whole command is one of the exact forms below, with
#     no other argument and no other text, so a chain, a pipe or a redirect never passes:
#       [npx | pnpm [exec]] (rhx | rhachet) init --hooks
#       [npx | pnpm [exec]] rhx git.branch.rebase (take | continue | abort)   (mid-rebase)
#   - a Read, Edit or Write of the repo's own package.json is admitted only when it has merge
#     conflict lines, so the clone can settle the source conflict that the init needs settled
#   - never an Edit of the manifest or the settings file: the init rewrites those
#   - every name here starts with `__rhx_door_`, so the dispatcher unsets the whole family before
#     a rule runs
######################################################################

# .what = the value of a json string key in the payload, or empty where the value has an escape
# .note = a value with a backslash or a quote inside never matches, so an escaped command
#   (a chain in quotes, a heredoc) is refused, never parsed
__rhx_door_value() {
  local key='' payload='' arg re
  for arg in "$@"; do
    case "$arg" in
      key=*) key="${arg#key=}" ;;
      payload=*) payload="${arg#payload=}" ;;
    esac
  done
  re="\"${key}\"[[:space:]]*:[[:space:]]*\"([^\"\\\\]*)\""
  [[ "$payload" =~ $re ]] && printf '%s' "${BASH_REMATCH[1]}"
  return 0
}

# whether a file has a merge conflict line at the start of a line
__rhx_door_file_has_conflict() {
  local file='' arg line
  for arg in "$@"; do
    case "$arg" in
      file=*) file="${arg#file=}" ;;
    esac
  done
  [[ -f "$file" ]] || return 1
  while IFS= read -r line || [[ -n "$line" ]]; do
    case "$line" in
      '<<<<<<<'* | '======='* | '>>>>>>>'*) return 0 ;;
    esac
  done < "$file"
  return 1
}

# whether a rebase is in progress in the repo at the cwd
__rhx_door_in_rebase() {
  local gitdir
  gitdir=$(git rev-parse --git-dir 2> /dev/null) || return 1
  [[ -d "$gitdir/rebase-merge" || -d "$gitdir/rebase-apply" ]]
}

# whether the call is the init cure, `[npx | pnpm [exec]] (rhx | rhachet) init --hooks`, whole
__rhx_door_admits_cure() {
  local event='' payload='' arg tool command
  for arg in "$@"; do
    case "$arg" in
      event=*) event="${arg#event=}" ;;
      payload=*) payload="${arg#payload=}" ;;
    esac
  done
  [[ "$event" == PreToolUse ]] || return 1
  tool=$(__rhx_door_value key=tool_name payload="$payload")
  [[ "$tool" == Bash ]] || return 1
  command=$(__rhx_door_value key=command payload="$payload")
  [[ "$command" =~ ^((npx|pnpm|pnpm\ exec)\ )?(rhx|rhachet)\ init\ --hooks$ ]]
}

__rhx_door_admits() {
  local event='' payload='' arg tool command file
  for arg in "$@"; do
    case "$arg" in
      event=*) event="${arg#event=}" ;;
      payload=*) payload="${arg#payload=}" ;;
    esac
  done

  [[ "$event" == PreToolUse ]] || return 1

  tool=$(__rhx_door_value key=tool_name payload="$payload")

  case "$tool" in
    Bash)
      command=$(__rhx_door_value key=command payload="$payload")
      [[ -n "$command" ]] || return 1

      # the cure: rewrite the generated files from the roles; `--hooks` alone, since `--roles`
      #   links a subset and the rewrite would drop the guards of every role left out
      __rhx_door_admits_cure event="$event" payload="$payload" && return 0

      # the rebase verbs, so a clone settles a rebase its conflict stopped
      #   `take` runs only with `--whos ours|theirs` and plain paths; `continue` may set unstaged edits aside
      [[ "$command" =~ ^((npx|pnpm|pnpm\ exec)\ )?rhx\ git\.branch\.rebase\ (take\ --whos\ (ours|theirs)(\ [A-Za-z0-9._/@][A-Za-z0-9._/=@+-]*)+|continue(\ --unstaged\ ignore)?|abort)$ ]] \
        && __rhx_door_in_rebase && return 0
      return 1
      ;;
    Read | Edit | Write)
      file=$(__rhx_door_value key=file_path payload="$payload")
      [[ -n "$file" ]] || return 1
      # the repo's package.json, from any directory a session starts in
      #   a relative path reads against the session dir, and only the file at the repo root passes
      local top
      top=$(git rev-parse --show-toplevel 2> /dev/null) || top="$PWD"
      [[ "$file" == /* ]] || file="$PWD/$file"
      [[ "$(__rhx_door_tracked_path path="$file")" == package.json ]] || return 1
      __rhx_door_file_has_conflict file="$top/package.json"
      return $?
      ;;
  esac
  return 1
}

# whether git lists a path as unmerged: a conflict left it with a side kept and the path not yet added
#   .note = the aftermath of `-merge` on a generated file; it ends when the path is added
__rhx_door_is_unmerged() {
  local path='' arg unmerged rel
  for arg in "$@"; do
    case "$arg" in
      path=*) path="${arg#path=}" ;;
    esac
  done
  rel=$(__rhx_door_tracked_path path="$path") || return 1
  unmerged=$(git ls-files -u -- "$rel" 2> /dev/null) || return 1
  [[ -n "$unmerged" ]]
}

# the path git tracks for a path, from the repo root
#   .note = git tracks the real path, never a path beneath a symlink: `.claude` leads to the actor dir
__rhx_door_tracked_path() {
  local path='' arg dir top rel
  for arg in "$@"; do
    case "$arg" in
      path=*) path="${arg#path=}" ;;
    esac
  done
  dir=$(cd "$(dirname "$path")" 2> /dev/null && pwd -P) || return 1
  top=$(git rev-parse --show-toplevel 2> /dev/null) || return 1
  top=$(cd "$top" 2> /dev/null && pwd -P) || return 1
  rel="${dir}/$(basename "$path")"
  printf '%s\n' "${rel#"$top"/}"
}

# name the calls the door admits; the rebase verbs only where a rebase is in progress
__rhx_door_tell() {
  if __rhx_door_in_rebase; then
    printf '%s\n' "   └─ until then, these alone may run" >&2
    printf '%s\n' "      ├─ npx rhx init --hooks" >&2
    printf '%s\n' "      └─ rhx git.branch.rebase" >&2
    printf '%s\n' "         ├─ take --whos ours|theirs <paths>" >&2
    printf '%s\n' "         ├─ continue [--unstaged ignore]" >&2
    printf '%s\n' "         └─ abort" >&2
    return 0
  fi
  printf '%s\n' "   └─ until then, this alone may run" >&2
  printf '%s\n' "      └─ npx rhx init --hooks" >&2
}
