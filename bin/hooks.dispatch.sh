#!/usr/bin/env bash
######################################################################
# .what = one claude hook process per event: run every role rule the
#         manifest names for this event, then merge their verdicts
#
# .why  = claude forked one process per role rule per tool call — three
#         of them an rhx boot. one bash process that runs each rule as a
#         subshell pays one boot, and each rule decides exactly as before
#
# usage (written into settings.of.repo.json by `rhx init`):
#   bash ./node_modules/rhachet/bin/hooks.dispatch.sh <manifest> <Event>
#
# manifest = one line per rule, fields split by \x1f, args split by \x1e:
#   event · matcher · timeout · author · kind · path · frame · args · command · when
#   kind ∈ rhx-skill | rhx-init | shell | exec | foreign
#   and above each a `#` line: where its role declared it, and the address of a plain command
#
# the parts, beside this file, in hooks.dispatch/:
#   rules.sh     which rules this event has
#   gates.sh     a gate per rule, which watches its budget, and how each went
#   verdicts.sh  each outcome → that rule's verdict
#   merge.sh     every verdict → the one that claude reads
#   tell.sh      what rhachet itself has to tell, at a boot and at a stop
#
# the merge, as claude merges separate hooks:
#   - any rule exits 2  → every exit-2 rule's stderr, in manifest order,
#     then any crashed rule's stderr, then one `🪝 … blocked by <rule>` line
#     per blocker (claude's label names the dispatcher); exit 2
#   - else, a rule emits a json decision (or the event reads stdout as
#     context) → that stdout, exit 0; of several json decisions, the strongest
#     is kept whole (deny > ask > allow, as claude ranks them), the first of
#     equal rank; a crashed rule beside it rides in the json `systemMessage`
#   - else, a rule crashed → its stderr; exit with its code (a non-block); a
#     crash that wrote no stderr names its rule, since claude labels the
#     dispatcher, not the rule
#   - else → every rule's stdout, in manifest order; exit 0
#   - a rule past its timeout is ended, and counted as a crash (exit 124, as
#     timeout(1) exits) whatever code its own traps then exit with; a child it
#     forked is not killed, as under claude
#   - a guard past a budget, or in quarantine, denies its call, since it gave
#     no verdict; so does one declared under `triggs` that crashed or timed out.
#     such a denial is lifted for a call that only mends that guard
#   - a rule whose matcher is no valid regex runs not, and counts as a crash
#   - a PermissionRequest decision (`"decision":{"behavior":…}`) ranks as the
#     PreToolUse one does
#   - at a stop, a json beside any other word, or a word for the person beside a
#     refusal, goes out as one json with all of it, exit 0. what rhachet has for
#     the brain refuses that stop, as a rule's exit 2 does
#
# guarantee:
#   - each rule runs in its own subshell, with the event's stdin, $0 set
#     to its path, default shell options, and none of this file's names
#     in scope; on bash < 5, or where the rule reads `$$`, it runs as
#     `bash <path>` instead
#   - the `$$` scan reads the rule file alone: a lib the rule sources that
#     reads `$$` sees this process's pid, shared by every sourced rule of
#     the event (a lock or temp name keyed on `$$` must not assume it is
#     the rule's own)
#   - an rhx rule prints the frame `rhx` printed (`🪨 run solid skill …`,
#     `💪 init role …`), and its stderr only on a nonzero exit, trimmed; a
#     json decision goes on with no frame
#   - with no gate here, or one that fails before a rule began, that rule runs
#     as ever, under this file's own watchdog
#   - an absent manifest, one of a version other than v1, a line it cannot
#     read, or per-call files it cannot create, fails closed with the fix
#     named: exit 2, save on SessionStart, on UserPromptSubmit, and on a Stop
#     claude already stopped once (`stop_hook_active`), which exit 1, so no
#     seat is stuck in a loop
#   - the per-call files are private (umask 077), named by pid plus a
#     random part, created under noclobber so a planted entry is never
#     written through, and removed on any exit
#   - RHACHET_HOOKS_DISPATCH_TRACE=<file> appends which rules ran or were
#     skipped, each exit, and the verdict to that file; stdout and stderr
#     are unchanged
######################################################################

__rhx_dispatch_t0="${EPOCHREALTIME:-}"
__rhx_dispatch_manifest="${1:-}"
__rhx_dispatch_event="${2:-}"

# the parts of this file, from beside it
__rhx_dispatch_bin="${BASH_SOURCE[0]%/*}"
[[ "$__rhx_dispatch_bin" == "${BASH_SOURCE[0]}" ]] && __rhx_dispatch_bin='.'
# .note = a path that starts at `./` is joined without it, so the path a fault names has no `./` in it
[[ "$__rhx_dispatch_bin" == . ]] && __rhx_dispatch_bin="$PWD"
[[ "$__rhx_dispatch_bin" == /* ]] || __rhx_dispatch_bin="$PWD/${__rhx_dispatch_bin#./}"
__rhx_dispatch_functions=()
for __rhx_dispatch_part in rules gates verdicts merge tell; do
  # .note = half an install is no manifest at fault: it is shown, and denies naught, since the install that mends it is a tool call too (F251)
  if [[ ! -r "$__rhx_dispatch_bin/hooks.dispatch/$__rhx_dispatch_part.sh" ]]; then
    printf '%s\n' "💥 MalfunctionError: hook dispatcher is not whole, so no hook of this event ran" >&2
    printf '%s\n' "   ├─ absent = $__rhx_dispatch_bin/hooks.dispatch/$__rhx_dispatch_part.sh" >&2
    printf '%s\n' "   └─ solve = install rhachet again, as this repo installs its packages: \`pnpm install\`, or \`npm install\`" >&2
    exit 1
  fi
  source "$__rhx_dispatch_bin/hooks.dispatch/$__rhx_dispatch_part.sh"
done

# read the event payload once; every rule reads its own copy
# .note = `cat` reads the pipe in one buffered pass; bash's own `read` takes a pipe one byte per
#   syscall, so a 1 MB Write payload would cost a million reads. the `.` sentinel keeps every
#   final newline of the payload, which a command substitution would strip
__rhx_dispatch_payload=$(cat; printf .)
__rhx_dispatch_payload="${__rhx_dispatch_payload%.}"

# the exit code of a refusal: 2 stops the event, as a guard that cannot load must. three events
#   take 1 (shown, never stopped), since a stop there cannot be cleared from the seat it stops:
#   - SessionStart: naught may block a brain's boot (F142)
#   - UserPromptSubmit: it would erase the human's prompt, on every prompt, until a re-sync
#   - Stop, once claude says a stop hook already refused it (`stop_hook_active`): a second refusal
#     would loop the seat, so the first stop is refused and names the fix, the next one passes
__rhx_dispatch_refuse=2
[[ "$__rhx_dispatch_event" == UserPromptSubmit || "$__rhx_dispatch_event" == SessionStart ]] && __rhx_dispatch_refuse=1
if [[ "$__rhx_dispatch_event" == Stop ]]; then
  __rhx_dispatch_re='"stop_hook_active"[[:space:]]*:[[:space:]]*true'
  [[ "$__rhx_dispatch_payload" =~ $__rhx_dispatch_re ]] && __rhx_dispatch_refuse=1
fi

# on such a second stop a rule finds RHACHET_HOOKS_STOP_HELD=1 in its env, so one whose fault the brain cannot
#   cure from its seat may refuse the first stop and let the next pass, with no read of the payload. the
#   payload alone sets it: a value the caller's env carries in is dropped first
unset RHACHET_HOOKS_STOP_HELD
[[ "$__rhx_dispatch_event" == Stop && "$__rhx_dispatch_refuse" == 1 ]] && export RHACHET_HOOKS_STOP_HELD=1

# fail closed when the manifest is absent: a guard that cannot load must never allow
if [[ -z "$__rhx_dispatch_manifest" || ! -f "$__rhx_dispatch_manifest" ]]; then
  printf '%s\n' "✋ ConstraintError: hook dispatch manifest not found" >&2
  printf '%s\n' "   ├─ manifest = ${__rhx_dispatch_manifest:-(none given)}" >&2
  printf '%s\n' "   ├─ event = ${__rhx_dispatch_event:-(none given)}" >&2
  printf '%s\n' "   └─ solve = run \`npx rhx init\` to rewrite it" >&2
  exit "$__rhx_dispatch_refuse"
fi

# fail closed on a manifest version this file does not read: a line of another shape would
#   misread its fields, and a misread guard is no guard
IFS= read -r __rhx_dispatch_head < "$__rhx_dispatch_manifest"
if [[ "$__rhx_dispatch_head" != '# rhachet hooks.dispatch manifest v1' && "$__rhx_dispatch_head" != '# rhachet hooks.dispatch manifest v1 '* ]]; then
  printf '%s\n' "✋ ConstraintError: hook dispatch manifest version is not one this dispatcher reads" >&2
  printf '%s\n' "   ├─ manifest = ${__rhx_dispatch_manifest}" >&2
  printf '%s\n' "   ├─ header = ${__rhx_dispatch_head}" >&2
  printf '%s\n' "   ├─ reads = v1" >&2
  printf '%s\n' "   └─ solve = run \`npx rhx init\`, with the rhachet this repo installs, to rewrite it" >&2
  exit "$__rhx_dispatch_refuse"
fi

# the per-call files have the payload and each rule's output, which can carry a prompt or an
#   inline secret: they are made private (umask 077), and removed on any exit, a kill included.
#   a rule runs under the umask this process was started with, read without a fork
# .note = each name carries the pid and a random part, so a file a SIGKILL left behind, or a pid
#   reused across namespaces, never meets a later call's name. each is still created under
#   noclobber (`set -C`): an entry already at the name, a planted symlink included, fails the
#   create, and the next try takes a fresh name; three failures refuse rather than write through
# .note = a child signaled before its first command runs this process's traps, EXIT included, so
#   the clean-up runs only in this process (BASHPID, bash ≥ 4); else a child would remove the
#   files its siblings still read, and the merge would read each absent output as a refusal
__rhx_dispatch_tmp="${TMPDIR:-/tmp}"
[[ "$__rhx_dispatch_tmp" == /* ]] || __rhx_dispatch_tmp="$PWD/$__rhx_dispatch_tmp"
__rhx_dispatch_base=''
trap 'if [[ -n "$__rhx_dispatch_base" && "${BASHPID:-$$}" == "$$" ]]; then rm -rf "${__rhx_dispatch_base}"*; fi' EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM
set -C
__rhx_dispatch_made=0
for __rhx_dispatch_try in 1 2 3; do
  __rhx_dispatch_name="${__rhx_dispatch_tmp}/rhachet.hooks.dispatch.$$.${RANDOM}${RANDOM}."
  if { umask > "${__rhx_dispatch_name}umask"; } 2> /dev/null; then
    __rhx_dispatch_base="$__rhx_dispatch_name"
    __rhx_dispatch_made=1
    break
  fi
done
if [[ "$__rhx_dispatch_made" == 1 ]]; then
  IFS= read -r __rhx_dispatch_umask < "${__rhx_dispatch_base}umask"
  umask 077
  __rhx_dispatch_made=0
  { printf '%s' "$__rhx_dispatch_payload" > "${__rhx_dispatch_base}in"; } 2> /dev/null && __rhx_dispatch_made=1
fi
if [[ "$__rhx_dispatch_made" != 1 ]]; then
  printf '%s\n' "✋ ConstraintError: hook dispatch cannot create its per-call files" >&2
  printf '%s\n' "   ├─ dir = ${__rhx_dispatch_tmp}" >&2
  printf '%s\n' "   ├─ event = ${__rhx_dispatch_event}" >&2
  printf '%s\n' "   └─ solve = point TMPDIR at a dir this person owns and can write" >&2
  exit "$__rhx_dispatch_refuse"
fi

# the key the event's matcher reads, per claude's hooks reference
# .note = only the events a dispatcher is written for (CLAUDE_EVENT_OF_BRAIN_HOOK_EVENT), plus
#   PermissionRequest, whose decision merge `[t22]` pins; any other event reads no key, so only a
#   `*` rule fits it, as on Stop and UserPromptSubmit
__rhx_dispatch_key=''
case "$__rhx_dispatch_event" in
  PreToolUse | PermissionRequest) __rhx_dispatch_keyname='tool_name' ;;
  SessionStart) __rhx_dispatch_keyname='source' ;;
  *) __rhx_dispatch_keyname='' ;;
esac
if [[ -n "$__rhx_dispatch_keyname" ]]; then
  __rhx_dispatch_re="\"${__rhx_dispatch_keyname}\"[[:space:]]*:[[:space:]]*\"([^\"]*)\""
  [[ "$__rhx_dispatch_payload" =~ $__rhx_dispatch_re ]] && __rhx_dispatch_key="${BASH_REMATCH[1]}"
fi

# a sourced rule needs bash ≥ 5 (BASH_ARGV0); below that, a rule runs as `bash <path>`
# .note = RHACHET_HOOKS_DISPATCH_SOURCE=0 asks for `bash <path>` on any bash: an operator's way
#   out if a rule ever misbehaves when sourced, and the way a test reaches the bash < 5 path
__rhx_dispatch_sourced=0
(( BASH_VERSINFO[0] >= 5 )) && [[ "${RHACHET_HOOKS_DISPATCH_SOURCE:-1}" != 0 ]] && __rhx_dispatch_sourced=1

# RHACHET_HOOKS_DISPATCH_TRACE=<file> appends one line per rule (skipped or run, its exit, its
#   kind) and one line per event (verdict, seconds) to that file: the lever for "why did my guard
#   not fire". it never touches stdout or stderr, so the verdict claude reads is unchanged
__rhx_dispatch_trace="${RHACHET_HOOKS_DISPATCH_TRACE:-}"
__rhx_dispatch_traced=''

# which rules, and who watches each
__rhx_dispatch_rules_read
for (( __rhx_dispatch_i = 0; __rhx_dispatch_i < __rhx_dispatch_n; __rhx_dispatch_i++ )); do
  # a rule file that vanished since the sync runs as declared
  if [[ "${__rhx_dispatch_kind[__rhx_dispatch_i]}" != foreign && ! -f "${__rhx_dispatch_path[__rhx_dispatch_i]}" ]]; then
    __rhx_dispatch_kind[__rhx_dispatch_i]=foreign
    __rhx_dispatch_frame[__rhx_dispatch_i]=''
    __rhx_dispatch_gone[__rhx_dispatch_i]=1
  fi
done
__rhx_dispatch_gate_found
__rhx_dispatch_dirs_made
__rhx_dispatch_pipes_made

# start each rule in its own subshell, all at once; one with a gate sleeps till that gate says go
for (( __rhx_dispatch_i = 0; __rhx_dispatch_i < __rhx_dispatch_n; __rhx_dispatch_i++ )); do
  if [[ "${__rhx_dispatch_gated[__rhx_dispatch_i]:-}" != 1 ]]; then
    __rhx_dispatch_is_refused && continue
    __rhx_dispatch_bare[__rhx_dispatch_i]=1
    __rhx_dispatch_now
    __rhx_dispatch_began[__rhx_dispatch_i]="$__rhx_dispatch_at"
  fi
  __rhx_dispatch_k="${__rhx_dispatch_kind[__rhx_dispatch_i]}"
  __rhx_dispatch_p="${__rhx_dispatch_path[__rhx_dispatch_i]}"

  # rhx ran a skill by its absolute path; `bash <path>` ran it by the path as declared
  [[ "$__rhx_dispatch_k" == rhx-skill || "$__rhx_dispatch_k" == rhx-init ]] && __rhx_dispatch_p="$PWD/$__rhx_dispatch_p"

  # .note = here, and in no function: a sourced rule would else have its `declare`s local, and our function in its call stack
  (
    # a rule that reads `$$` runs as its own process: a sourced subshell would read the dispatcher's pid
    __rhx_dispatch_src=''
    [[ "$__rhx_dispatch_sourced" == 1 && "$__rhx_dispatch_k" != foreign && "$__rhx_dispatch_k" != exec ]] && IFS= read -r -d '' __rhx_dispatch_src < "$__rhx_dispatch_p"
    [[ "$__rhx_dispatch_src" == *'$$'* ]] && __rhx_dispatch_sourced=0

    # the rule's path and args become the positional params
    __rhx_dispatch_argv=()
    [[ -n "${__rhx_dispatch_args[__rhx_dispatch_i]}" ]] && IFS=$'\x1e' read -r -a __rhx_dispatch_argv <<< "${__rhx_dispatch_args[__rhx_dispatch_i]}"
    set -- "$__rhx_dispatch_p" "${__rhx_dispatch_argv[@]}"
    # a create that fails (a planted entry, a full disk) runs no rule; the merge reads the absent
    #   output files as a refusal, so the guard is never skipped
    exec < "${__rhx_dispatch_base}in" > "${__rhx_dispatch_base}${__rhx_dispatch_i}.out" 2> "${__rhx_dispatch_base}${__rhx_dispatch_i}.err" || exit 2

    # whose shell this is, by its pid and the moment it began, since a pid may be another's later (F254)
    __rhx_dispatch_d="${__rhx_dispatch_dir[__rhx_dispatch_i]:-}"
    if [[ -n "$__rhx_dispatch_d" ]]; then
      IFS= read -r __rhx_dispatch_word 2> /dev/null < "/proc/${BASHPID}/stat"
      read -r -a __rhx_dispatch_argv <<< "${__rhx_dispatch_word##*") "}"
      { printf '%s\n' "${BASHPID} ${__rhx_dispatch_argv[19]}" > "$__rhx_dispatch_d/shell" && : > "$__rhx_dispatch_d/timedout"; } 2> /dev/null || __rhx_dispatch_d=''
    fi

    # its gate's word: go, or go behind a disk fence, or as a keeper. a dispatcher that is gone says naught, so the sleep has an end
    __rhx_dispatch_by=()
    if [[ "${__rhx_dispatch_gated[__rhx_dispatch_i]:-}" == 1 ]]; then
      __rhx_dispatch_word=''
      __rhx_dispatch_f=''
      IFS=' ' read -r -t "$(( __rhx_dispatch_span + 10 ))" __rhx_dispatch_word __rhx_dispatch_f <> "${__rhx_dispatch_base}${__rhx_dispatch_i}.go"
      case "$__rhx_dispatch_word" in
        go) ;;
        fence) __rhx_dispatch_by=("$__rhx_dispatch_gate" fence --by "$__rhx_dispatch_f" --) ;;
        # a keeper's server may write on long after this event, so its output goes where no one waits for its end
        #   and the verdict must know that its words came that way
        keep)
          __rhx_dispatch_by=("$__rhx_dispatch_gate" keep --as "$__rhx_dispatch_f" --)
          { : > "${__rhx_dispatch_base}${__rhx_dispatch_i}.keeps"; } 2> /dev/null
          ;;
        *) exit 1 ;;
      esac
    fi

    # the output files are private; the rule itself runs under the umask claude gave this process,
    #   with the shell options a fresh bash has (noclobber guarded only the dispatcher's own files)
    umask "$__rhx_dispatch_umask"
    set +C

    # whose hook an `rhx` in there is, and when it began, by a clock that counts a sleep of the box (F246, F267, F271)
    unset RHACHET_MECH_HOOK
    if [[ -n "$__rhx_dispatch_d" ]]; then
      IFS=' ' read -r __rhx_dispatch_word __rhx_dispatch_f < /proc/uptime
      export RHACHET_MECH_HOOK="${__rhx_dispatch_word} ${__rhx_dispatch_d}"$'\n'"${__rhx_dispatch_lines[__rhx_dispatch_i]}"
    fi

    # what each invocation of ours has: a dir of its own to write in, and our stand-ins ahead on the PATH
    if [[ -n "$__rhx_dispatch_trigg" && "${OSTYPE:-}" == linux* && -z "${__rhx_dispatch_gone[__rhx_dispatch_i]:-}" && -n "${__rhx_dispatch_place[__rhx_dispatch_i]}" ]]; then
      export RHACHET_MECH_DIR="$PWD/.agent/.cache/${__rhx_dispatch_place[__rhx_dispatch_i]}"
      [[ -d "$RHACHET_MECH_DIR" ]] || mkdir -p "$RHACHET_MECH_DIR" 2> /dev/null
      [[ -d "$__rhx_dispatch_bin/mech.refuse" && ":${PATH:-}:" != *":$__rhx_dispatch_bin/mech.refuse:"* ]] && PATH="$__rhx_dispatch_bin/mech.refuse:${PATH:-}"
    fi

    # a declared command with no rule file runs as claude ran it
    [[ "$__rhx_dispatch_k" == foreign ]] && exec "${__rhx_dispatch_by[@]}" /bin/sh -c "${__rhx_dispatch_command[__rhx_dispatch_i]}"

    # a file with a shebang other than bash runs as its own process, as rhx ran it
    [[ "$__rhx_dispatch_k" == exec ]] && exec "${__rhx_dispatch_by[@]}" "$@"

    # bash < 5: no BASH_ARGV0, so the rule runs as `bash <path>`; a fence, or a keeper's output, is around a process of its own too
    [[ "$__rhx_dispatch_sourced" == 0 || "${#__rhx_dispatch_by[@]}" != 0 ]] && exec "${__rhx_dispatch_by[@]}" bash "$@"

    # bash ≥ 5: source the rule with $0 set to its path, as its own process would see it, once this
    #   file's names have left scope, so the rule sees the shell its own process saw
    unset -f "${__rhx_dispatch_functions[@]}"
    unset "${!__rhx_dispatch_@}"
    BASH_ARGV0="$1"
    shift
    source "$0" "$@"
  ) &
  __rhx_dispatch_pid[__rhx_dispatch_i]=$!
done

# hear how each went; whatever no gate took is under the watchdog of this file
__rhx_dispatch_tell_begun
__rhx_dispatch_gates_started
__rhx_dispatch_gates_watched
__rhx_dispatch_gates_begun
__rhx_dispatch_rules_watched
__rhx_dispatch_gates_over
__rhx_dispatch_rules_over
__rhx_dispatch_words_heard

# say the one verdict, with what rhachet has to tell in it, and only then see to what no one waits on
__rhx_dispatch_verdicts
__rhx_dispatch_tell_heard
__rhx_dispatch_tell_said
__rhx_dispatch_exit=$?
__rhx_dispatch_unwatched_told
__rhx_dispatch_tell_over
exit "$__rhx_dispatch_exit"
