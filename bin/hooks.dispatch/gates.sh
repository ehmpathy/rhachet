# .what = start a gate for each rule, hear how each went, and end whatever would keep claude past its own limit
# .why  = a gate sets a rule's budget and watches it, and the dispatcher alone can wait on the rule. so the two talk by
#         pipes: `go` to the rule, words to us, and the rule's exit code back
#
# .note = a gate that can't is no reason to skip a rule: the rule then runs under the watchdog that each had before
# .note = the end of a gate's words, after `began` and with no outcome, is a gate that died. so no read here has a
#   clock of its own: the watchdog over the gates ends one that is stuck, and its end is heard

__rhx_dispatch_functions+=(__rhx_dispatch_now __rhx_dispatch_gate_found __rhx_dispatch_dirs_made __rhx_dispatch_pipes_made __rhx_dispatch_gates_started __rhx_dispatch_gates_watched __rhx_dispatch_gate_lacks __rhx_dispatch_has_marker __rhx_dispatch_marker_lift __rhx_dispatch_is_refused __rhx_dispatch_gates_begun __rhx_dispatch_gates_over __rhx_dispatch_words_heard __rhx_dispatch_rules_watched __rhx_dispatch_rules_over __rhx_dispatch_unwatched_told)

# how long a word that goes with an outcome is waited for, and how long a program of rhachet's own may take, in
#   seconds: `hookWordsWait` and `hookAidWait`
__rhx_dispatch_words_wait=1
__rhx_dispatch_aid_wait=3

# .what = the moment, in µs, into __rhx_dispatch_at; 0 where this bash has no such clock
__rhx_dispatch_now() {
  __rhx_dispatch_at="${EPOCHREALTIME:-0}"
  __rhx_dispatch_at="${__rhx_dispatch_at//[.,]/}"
}

# .what = this event's trigg; and the gate, and rhachet's own program, where this box has them
__rhx_dispatch_gate_found() {
  __rhx_dispatch_gate=''
  __rhx_dispatch_aid=''
  __rhx_dispatch_cause=absent
  __rhx_dispatch_owed=''
  __rhx_dispatch_wg=''
  __rhx_dispatch_trigg=''
  case "$__rhx_dispatch_event" in
    SessionStart) __rhx_dispatch_trigg=brain.onBoot ;;
    PreToolUse) __rhx_dispatch_trigg=brain.onTool ;;
    UserPromptSubmit) __rhx_dispatch_trigg=brain.onTalk ;;
    Stop) __rhx_dispatch_trigg=brain.onStop ;;
  esac
  [[ "${OSTYPE:-}" == linux* && -n "$__rhx_dispatch_trigg" ]] || return 0
  [[ -x "$__rhx_dispatch_bin/run.bun.rhachet-roles.bc" ]] && __rhx_dispatch_aid="$__rhx_dispatch_bin/run.bun.rhachet-roles.bc"
  [[ "${HOSTTYPE:-}" == x86_64 ]] || __rhx_dispatch_cause=arch
  (( BASH_VERSINFO[0] >= 5 )) && [[ "$__rhx_dispatch_cause" == absent && -x "$__rhx_dispatch_bin/mech.gate" ]] && __rhx_dispatch_gate="$__rhx_dispatch_bin/mech.gate"
  return 0
}

# .what = a private dir for each rule that may have an `rhx` inside it: what its shell, its gate, and that `rhx` tell
#         each other, and whose hook it is (F246, F254)
__rhx_dispatch_dirs_made() {
  [[ "${OSTYPE:-}" == linux* && -n "$__rhx_dispatch_trigg" ]] || return 0
  __rhx_dispatch_made_dirs=()
  for (( __rhx_dispatch_i = 0; __rhx_dispatch_i < __rhx_dispatch_n; __rhx_dispatch_i++ )); do
    [[ "${__rhx_dispatch_address[__rhx_dispatch_i]}" == skill://* && -z "${__rhx_dispatch_gone[__rhx_dispatch_i]:-}" ]] && continue
    __rhx_dispatch_dir[__rhx_dispatch_i]="${__rhx_dispatch_base}${__rhx_dispatch_i}.d"
    __rhx_dispatch_made_dirs+=("${__rhx_dispatch_dir[__rhx_dispatch_i]}")
  done
  (( ${#__rhx_dispatch_made_dirs[@]} > 0 )) || return 0

  # with none, each such rule runs as ever, and an `rhx` in it is a call of its own
  mkdir "${__rhx_dispatch_made_dirs[@]}" 2> /dev/null || __rhx_dispatch_dir=()
}

# .what = the pipes of this event, all by one process; where they can't be made, no gate is asked
# .note = a rule whose file is gone since the init, and a plain command with no address on its line, have no gate
__rhx_dispatch_pipes_made() {
  __rhx_dispatch_pipes=()
  if [[ -n "$__rhx_dispatch_gate" ]]; then
    for (( __rhx_dispatch_i = 0; __rhx_dispatch_i < __rhx_dispatch_n; __rhx_dispatch_i++ )); do
      [[ -n "${__rhx_dispatch_address[__rhx_dispatch_i]}" && -z "${__rhx_dispatch_gone[__rhx_dispatch_i]:-}" ]] || continue
      __rhx_dispatch_gated[__rhx_dispatch_i]=1
      __rhx_dispatch_pipes+=("${__rhx_dispatch_base}${__rhx_dispatch_i}."{go,say,verdict,code})
    done
  fi
  (( ${#__rhx_dispatch_pipes[@]} > 0 )) || return 0
  timeout -s KILL "$__rhx_dispatch_aid_wait" "$__rhx_dispatch_gate" pipes "${__rhx_dispatch_base}bell" "${__rhx_dispatch_pipes[@]}" < /dev/null > /dev/null 2>&1 && return 0
  __rhx_dispatch_gated=()
  __rhx_dispatch_pipes=()
  __rhx_dispatch_cause=silent
}

# .what = a gate for each rule, once every rule's shell is there, asleep
# .note = each pipe is opened both ways for a moment, so that no open waits for its other end. a gate has the one end
#   that its words go by, and once it is gone we hear the end of them
__rhx_dispatch_gates_started() {
  (( ${#__rhx_dispatch_pipes[@]} > 0 )) || return 0
  __rhx_dispatch_now
  __rhx_dispatch_left=$(( __rhx_dispatch_span * 1000 - (__rhx_dispatch_at - ${__rhx_dispatch_t0//[.,]/}) / 1000 ))
  (( __rhx_dispatch_left > 0 )) || __rhx_dispatch_left=1
  __rhx_dispatch_due=$(( __rhx_dispatch_at + __rhx_dispatch_left * 1000 ))
  printf -v __rhx_dispatch_within '%d.%03d' $(( __rhx_dispatch_left / 1000 )) $(( __rhx_dispatch_left % 1000 ))
  for (( __rhx_dispatch_i = 0; __rhx_dispatch_i < __rhx_dispatch_n; __rhx_dispatch_i++ )); do
    [[ "${__rhx_dispatch_gated[__rhx_dispatch_i]:-}" == 1 ]] || continue
    __rhx_dispatch_by="${__rhx_dispatch_base}${__rhx_dispatch_i}"
    __rhx_dispatch_flags=(--tree "$PWD" --skill "${__rhx_dispatch_address[__rhx_dispatch_i]}" --trigg "hook://${__rhx_dispatch_trigg}" --invoke "${__rhx_dispatch_command[__rhx_dispatch_i]}" --within "$__rhx_dispatch_within")
    [[ -n "${__rhx_dispatch_role[__rhx_dispatch_i]}" ]] && __rhx_dispatch_flags+=(--role "${__rhx_dispatch_role[__rhx_dispatch_i]}")
    [[ -n "${RHACHET_CLONE_SERIAL:-}" ]] && __rhx_dispatch_flags+=(--clone "$RHACHET_CLONE_SERIAL")

    # a hook that can deny no tool call; any other is a guard
    [[ "$__rhx_dispatch_event" == PreToolUse ]] || __rhx_dispatch_flags+=(--plain)

    # under `triggs` a hook's time is a budget, which its gate reads by itself (F168)
    [[ "${__rhx_dispatch_form[__rhx_dispatch_i]}" == onBrain ]] && __rhx_dispatch_flags+=(--timeout "${__rhx_dispatch_timeout[__rhx_dispatch_i]}")
    [[ -n "${__rhx_dispatch_dir[__rhx_dispatch_i]:-}" ]] && __rhx_dispatch_flags+=(--shell "${__rhx_dispatch_dir[__rhx_dispatch_i]}")
    exec {__rhx_dispatch_said}<> "${__rhx_dispatch_by}.say" {__rhx_dispatch_word}<> "${__rhx_dispatch_by}.verdict"
    exec {__rhx_dispatch_hears[__rhx_dispatch_i]}< "${__rhx_dispatch_by}.say" {__rhx_dispatch_ears[__rhx_dispatch_i]}< "${__rhx_dispatch_by}.verdict" {__rhx_dispatch_mouths[__rhx_dispatch_i]}<> "${__rhx_dispatch_by}.code"
    "$__rhx_dispatch_gate" join "${__rhx_dispatch_flags[@]}" --say "$__rhx_dispatch_said" --verdict "$__rhx_dispatch_word" --pid "${__rhx_dispatch_pid[__rhx_dispatch_i]}" --go "${__rhx_dispatch_by}.go" < "${__rhx_dispatch_by}.code" > /dev/null 2>&1 &
    __rhx_dispatch_gates[__rhx_dispatch_i]=$!
    exec {__rhx_dispatch_said}>&- {__rhx_dispatch_word}>&-
  done
}

# .what = one child that ends each gate which is still there past the event's own time (F204)
# .why  = a gate that is stuck reads no clock, so it would keep us on its pipe past claude's limit, and a peer's denial
#         with it
#
# .note = it sleeps in a read, so it has no child of its own to leave behind. a pid is ended only where it is a child of
#   ours still, since the number may be another's by then
__rhx_dispatch_gates_watched() {
  (( ${#__rhx_dispatch_pipes[@]} > 0 )) || return 0
  (
    IFS= read -r -t "$(( __rhx_dispatch_left / 1000 + 1 + __rhx_dispatch_words_wait ))" __rhx_dispatch_word <> "${__rhx_dispatch_base}bell"
    (( $? > 128 )) || exit 0
    for __rhx_dispatch_kp in "${__rhx_dispatch_gates[@]}"; do
      { IFS= read -r __rhx_dispatch_word < "/proc/${__rhx_dispatch_kp}/stat"; } 2> /dev/null || continue
      __rhx_dispatch_word="${__rhx_dispatch_word##*") "}"
      [[ "${__rhx_dispatch_word:2}" == "$$ "* ]] && kill -KILL "$__rhx_dispatch_kp" 2> /dev/null
    done
  ) < /dev/null > /dev/null 2>&1 &
  __rhx_dispatch_wg=$!
}

# .what = the rule at `i`, which its gate can't take: refused where it is quarantined, else told to go, under the
#         watchdog below; and the cause ($1)
__rhx_dispatch_gate_lacks() {
  __rhx_dispatch_gated[__rhx_dispatch_i]=0
  __rhx_dispatch_lacks[__rhx_dispatch_i]="$1"
  __rhx_dispatch_word=go
  __rhx_dispatch_is_refused && __rhx_dispatch_word=no
  if [[ "$__rhx_dispatch_word" == go ]]; then
    __rhx_dispatch_bare[__rhx_dispatch_i]=1
    __rhx_dispatch_now
    __rhx_dispatch_began[__rhx_dispatch_i]="$__rhx_dispatch_at"
  fi

  # it stays open here, since a word in a pipe goes with the last who has it open
  exec {__rhx_dispatch_goes[__rhx_dispatch_i]}<> "${__rhx_dispatch_base}${__rhx_dispatch_i}.go"
  printf '%s\n' "$__rhx_dispatch_word" >&"${__rhx_dispatch_goes[__rhx_dispatch_i]}"
}

# .what = is there a marker for the rule at `i`, on this event and for this clone? by a file check each, and no process
# .note = the one it finds stays named, for `marker_lift`: its skill, trigg, and clone, each `all` or this one; its place
# .note = `[i009]`: a marker binds by its path alone, on a box with no gate too
# .note = the narrowest first, and the same places, as the gate and `rhx` look: the worktree, this person's home, and
#   the ram of this worktree, where one waits that a full disk would not take
__rhx_dispatch_has_marker() {
  [[ -n "$__rhx_dispatch_trigg" && -n "${__rhx_dispatch_place[__rhx_dispatch_i]}" ]] || return 1
  __rhx_dispatch_mps=("$PWD/.agent/.cache/repo=rhachet/skill=mech/quarantine" "${HOME:-}/.rhachet/quarantine")

  # a dir there is named by a hash, and says whose it is in a file, so none is worked out here
  for __rhx_dispatch_mp in "${XDG_RUNTIME_DIR:-/run/user/$UID}"/rhachet/*/unwritten; do
    [[ -d "$__rhx_dispatch_mp" ]] || continue
    __rhx_dispatch_mt=''
    { IFS= read -r __rhx_dispatch_mt < "${__rhx_dispatch_mp%/unwritten}/tree"; } 2> /dev/null
    [[ -n "$__rhx_dispatch_mt" && "$__rhx_dispatch_mt" -ef "$PWD" ]] && __rhx_dispatch_mps+=("$__rhx_dispatch_mp")
  done
  for __rhx_dispatch_ms in "${__rhx_dispatch_place[__rhx_dispatch_i]}" repo=all/role=all/skill=all; do
    for __rhx_dispatch_mt in "hook%3A%2F%2F${__rhx_dispatch_trigg}" all; do
      for __rhx_dispatch_mc in ${RHACHET_CLONE_SERIAL:+"$RHACHET_CLONE_SERIAL"} all; do
        for __rhx_dispatch_mp in "${__rhx_dispatch_mps[@]}"; do
          [[ -e "$__rhx_dispatch_mp/$__rhx_dispatch_ms/trigg=$__rhx_dispatch_mt/clone=$__rhx_dispatch_mc.json" ]] && return 0
        done
      done
    done
  done
  return 1
}

# .what = the command that lifts the marker just found, into __rhx_dispatch_mv, as `asMechQuarantineDelCall` writes it
__rhx_dispatch_marker_lift() {
  __rhx_dispatch_mv='rhx roles mech quarantine del'
  [[ "$__rhx_dispatch_ms" == repo=all/role=all/skill=all ]] || __rhx_dispatch_mv="${__rhx_dispatch_mv} --skill ${__rhx_dispatch_address[__rhx_dispatch_i]}"
  [[ "$__rhx_dispatch_mt" == all ]] || __rhx_dispatch_mv="${__rhx_dispatch_mv} --trigg hook://${__rhx_dispatch_trigg}"
  [[ "$__rhx_dispatch_mc" == all ]] || __rhx_dispatch_mv="${__rhx_dispatch_mv} --clone @:${__rhx_dispatch_mc}"
  [[ "$__rhx_dispatch_mp" == "${HOME:-}/.rhachet/quarantine" ]] && __rhx_dispatch_mv="${__rhx_dispatch_mv} --scope grove"
  __rhx_dispatch_mv="${__rhx_dispatch_mv} --mode apply"
}

# .what = turn the rule at `i` away where a marker is there, with whatever rhachet has to say of it
# .note = the marker refuses by itself. `mech admit` counts it, puts it on record, and says why: with no answer from it
#   the refusal stands. it lets a rule go only where that marker was lifted meanwhile
__rhx_dispatch_is_refused() {
  __rhx_dispatch_has_marker || return 1
  if [[ -n "$__rhx_dispatch_aid" && -n "${__rhx_dispatch_role[__rhx_dispatch_i]}" ]]; then
    __rhx_dispatch_said=$(timeout -s KILL "$__rhx_dispatch_aid_wait" "$__rhx_dispatch_aid" mech admit --skill "${__rhx_dispatch_address[__rhx_dispatch_i]}" --trigg "hook://${__rhx_dispatch_trigg}" --invoke "${__rhx_dispatch_command[__rhx_dispatch_i]}" --role "${__rhx_dispatch_role[__rhx_dispatch_i]}" ${RHACHET_CLONE_SERIAL:+--clone "$RHACHET_CLONE_SERIAL"} < /dev/null 2> /dev/null)
    __rhx_dispatch_rs=$?
    (( __rhx_dispatch_rs == 0 )) && return 1
    (( __rhx_dispatch_rs == 2 )) && __rhx_dispatch_told[__rhx_dispatch_i]="${__rhx_dispatch_said}"$'\n'
  fi
  __rhx_dispatch_went[__rhx_dispatch_i]='refused quarantined'
}

# .what = the first word of each gate. all of them come before any outcome is waited for, so a gate that never came up
#         waits on no slow peer
__rhx_dispatch_gates_begun() {
  for (( __rhx_dispatch_i = 0; __rhx_dispatch_i < __rhx_dispatch_n; __rhx_dispatch_i++ )); do
    [[ "${__rhx_dispatch_gated[__rhx_dispatch_i]:-}" == 1 ]] || continue
    __rhx_dispatch_word=''
    IFS= read -r -u "${__rhx_dispatch_ears[__rhx_dispatch_i]}" __rhx_dispatch_word
    case "$__rhx_dispatch_word" in
      began | 'refused '*) __rhx_dispatch_went[__rhx_dispatch_i]="$__rhx_dispatch_word" ;;
      'unable '*) __rhx_dispatch_gate_lacks "${__rhx_dispatch_word#unable }" ;;
      *)
        # one that was stuck till the watchdog ended it left no time to run its rule in
        __rhx_dispatch_now
        if (( __rhx_dispatch_at < __rhx_dispatch_due )); then
          __rhx_dispatch_gate_lacks silent
        else
          __rhx_dispatch_went[__rhx_dispatch_i]=lost
        fi
        ;;
    esac
  done
}

# .what = how each rule with a gate went, and its exit code, which that gate is told since we alone can read it
__rhx_dispatch_gates_over() {
  for (( __rhx_dispatch_i = 0; __rhx_dispatch_i < __rhx_dispatch_n; __rhx_dispatch_i++ )); do
    [[ "${__rhx_dispatch_gated[__rhx_dispatch_i]:-}" == 1 ]] || continue
    if [[ "${__rhx_dispatch_went[__rhx_dispatch_i]}" == began ]]; then
      __rhx_dispatch_word=''
      IFS= read -r -u "${__rhx_dispatch_ears[__rhx_dispatch_i]}" __rhx_dispatch_word
      __rhx_dispatch_went[__rhx_dispatch_i]="${__rhx_dispatch_word:-lost}"
    fi

    # one that was turned away, or lost its gate, may be asleep still. one that is over is no one to end
    case "${__rhx_dispatch_went[__rhx_dispatch_i]}" in
      'refused '* | lost) kill -KILL "${__rhx_dispatch_pid[__rhx_dispatch_i]}" 2> /dev/null ;;
    esac
    wait "${__rhx_dispatch_pid[__rhx_dispatch_i]}" 2> /dev/null
    __rhx_dispatch_code[__rhx_dispatch_i]=$?
    [[ "${__rhx_dispatch_went[__rhx_dispatch_i]}" == ended ]] && printf '%s\n' "${__rhx_dispatch_code[__rhx_dispatch_i]}" >&"${__rhx_dispatch_mouths[__rhx_dispatch_i]}"

    # what a dead gate left counts in a width till someone ends it, and the next start may be an hour away
    [[ "${__rhx_dispatch_went[__rhx_dispatch_i]}" == lost ]] && { "$__rhx_dispatch_gate" reap "$PWD" < /dev/null > /dev/null 2>&1 & }
  done
  # .note = told by its bell, and never by a signal: the end of the first stuck gate wakes us, while the watchdog may
  #   have more of them to end. the bell stays open here till it has gone, so the word is there however late it looks
  if [[ -n "$__rhx_dispatch_wg" ]]; then
    exec {__rhx_dispatch_said}<> "${__rhx_dispatch_base}bell"
    printf '\n' >&"$__rhx_dispatch_said"
    wait "$__rhx_dispatch_wg" 2> /dev/null
    exec {__rhx_dispatch_said}>&-
  fi
}

# .what = what rhachet says of each rule that a budget cancelled: a settler writes it, so it comes a moment after the
#         outcome, and is waited for `hookWordsWait` in all
__rhx_dispatch_words_heard() {
  __rhx_dispatch_now
  __rhx_dispatch_until=$(( __rhx_dispatch_at + __rhx_dispatch_words_wait * 1000000 ))
  for (( __rhx_dispatch_i = 0; __rhx_dispatch_i < __rhx_dispatch_n; __rhx_dispatch_i++ )); do
    [[ "${__rhx_dispatch_gated[__rhx_dispatch_i]:-}" == 1 && "${__rhx_dispatch_went[__rhx_dispatch_i]}" == 'cancelled '* ]] || continue
    __rhx_dispatch_now
    __rhx_dispatch_left=$(( __rhx_dispatch_until - __rhx_dispatch_at ))
    (( __rhx_dispatch_left > 1000 )) || __rhx_dispatch_left=1000
    printf -v __rhx_dispatch_left '%d.%06d' $(( __rhx_dispatch_left / 1000000 )) $(( __rhx_dispatch_left % 1000000 ))
    __rhx_dispatch_word=''
    IFS= read -r -d '' -t "$__rhx_dispatch_left" -u "${__rhx_dispatch_hears[__rhx_dispatch_i]}" __rhx_dispatch_word
    __rhx_dispatch_told[__rhx_dispatch_i]="$__rhx_dispatch_word"
  done
}

# .what = a watchdog that ends each rule with no gate that outlives its timeout, and marks it so the merge reads a crash
__rhx_dispatch_rules_watched() {
  __rhx_dispatch_wd=''
  (( ${#__rhx_dispatch_bare[@]} > 0 )) || return 0

  # where a skill's file was moved, the `rhx` of its call finds it, and ends it at its own wall. ours began first, so
  #   it would always win, and its strike and its reason with it. so such a rule has the whole span of the event
  for __rhx_dispatch_j in "${!__rhx_dispatch_bare[@]}"; do
    [[ -n "${__rhx_dispatch_gone[__rhx_dispatch_j]:-}" && "${__rhx_dispatch_form[__rhx_dispatch_j]}" == triggs ]] && __rhx_dispatch_timeout[__rhx_dispatch_j]="$__rhx_dispatch_span"
  done
  (
    # stopped by USR1, a signal this process does not trap: a USR1 that lands before this line
    #   ends the watchdog by default, where a TERM would run this process's TERM and EXIT traps
    __rhx_dispatch_sleep=''
    trap 'if [[ -n "$__rhx_dispatch_sleep" ]]; then kill "$__rhx_dispatch_sleep" 2>/dev/null; fi; exit 0' USR1
    __rhx_dispatch_elapsed=0
    __rhx_dispatch_grace=2
    while :; do
      # the next deadline among the rules still alive: its timeout, or, once sent TERM, its grace
      __rhx_dispatch_next=''
      for __rhx_dispatch_j in "${!__rhx_dispatch_bare[@]}"; do
        __rhx_dispatch_t="${__rhx_dispatch_timeout[__rhx_dispatch_j]}"
        [[ -n "${__rhx_dispatch_killat[__rhx_dispatch_j]:-}" ]] && __rhx_dispatch_t="${__rhx_dispatch_killat[__rhx_dispatch_j]}"
        if (( __rhx_dispatch_t > __rhx_dispatch_elapsed )) && kill -0 "${__rhx_dispatch_pid[__rhx_dispatch_j]}" 2>/dev/null; then
          if [[ -z "$__rhx_dispatch_next" ]] || (( __rhx_dispatch_t < __rhx_dispatch_next )); then
            __rhx_dispatch_next="$__rhx_dispatch_t"
          fi
        fi
      done
      [[ -z "$__rhx_dispatch_next" ]] && exit 0
      # .note = a USR1 between the two lines below leaves that sleep behind: it has no stream of claude's, or
      #   claude would wait for the end of it
      sleep $((__rhx_dispatch_next - __rhx_dispatch_elapsed)) < /dev/null > /dev/null 2>&1 &
      __rhx_dispatch_sleep=$!
      wait "$__rhx_dispatch_sleep"
      __rhx_dispatch_elapsed="$__rhx_dispatch_next"

      # past its timeout, a rule is sent TERM; past its grace too, KILL, since a TERM trap waits on
      #   the rule's foreground child and would keep every verdict past claude's own timeout
      # .note = each kill targets the one pid this dispatcher forked; a child the rule left runs
      #   on, as a child of a timed-out hook did under claude (rule.forbid.unscoped-process-kills).
      #   an `rhx` in there reads the mark in the private dir, and ends its own invocation (F259)
      for __rhx_dispatch_j in "${!__rhx_dispatch_bare[@]}"; do
        __rhx_dispatch_kp="${__rhx_dispatch_pid[__rhx_dispatch_j]}"
        __rhx_dispatch_ka="${__rhx_dispatch_killat[__rhx_dispatch_j]:-}"
        if kill -0 "$__rhx_dispatch_kp" 2>/dev/null; then
          [[ -n "$__rhx_dispatch_ka" ]] && (( __rhx_dispatch_ka <= __rhx_dispatch_elapsed )) && kill -KILL "$__rhx_dispatch_kp" 2>/dev/null
          if [[ -z "$__rhx_dispatch_ka" ]] && (( __rhx_dispatch_timeout[__rhx_dispatch_j] <= __rhx_dispatch_elapsed )); then
            { : > "${__rhx_dispatch_base}${__rhx_dispatch_j}.timeout"; } 2> /dev/null
            [[ -n "${__rhx_dispatch_dir[__rhx_dispatch_j]:-}" ]] && { printf . >> "${__rhx_dispatch_dir[__rhx_dispatch_j]}/timedout"; } 2> /dev/null
            kill -TERM "$__rhx_dispatch_kp" 2>/dev/null
            __rhx_dispatch_killat[__rhx_dispatch_j]=$((__rhx_dispatch_elapsed + __rhx_dispatch_grace))
          fi
        fi
      done
    done
  ) &
  __rhx_dispatch_wd=$!
}

# .what = the exit code of each rule with no gate, in manifest order, and how it went
__rhx_dispatch_rules_over() {
  for __rhx_dispatch_i in "${!__rhx_dispatch_bare[@]}"; do
    # .note = bash reports a job a signal ended (`line N: <pid> Killed  ( <the subshell source> )`)
    #   on the stderr of the `wait` that reaps it; the timeout line names the rule instead
    wait "${__rhx_dispatch_pid[__rhx_dispatch_i]}" 2> /dev/null
    __rhx_dispatch_code[__rhx_dispatch_i]=$?
    __rhx_dispatch_went[__rhx_dispatch_i]=ended

    # .note = the marker is written only for a rule `kill -0` finds alive at its deadline; this
    #   process reaps each child as its SIGCHLD lands, so a rule that ended before its deadline is
    #   gone by then, and its own verdict stands
    [[ -f "${__rhx_dispatch_base}${__rhx_dispatch_i}.timeout" ]] && __rhx_dispatch_went[__rhx_dispatch_i]=timedout

    # one line for the settler: a tab, or a percent, inside a field would read as another
    # .note = an `rhx` of a rule whose file is gone puts itself on record, and is all there is of that rule
    [[ -n "$__rhx_dispatch_aid" && -z "${__rhx_dispatch_gone[__rhx_dispatch_i]:-}" && -n "${__rhx_dispatch_address[__rhx_dispatch_i]}" && -n "${__rhx_dispatch_role[__rhx_dispatch_i]}" ]] || continue
    __rhx_dispatch_now
    __rhx_dispatch_word="${__rhx_dispatch_code[__rhx_dispatch_i]}"
    [[ "${__rhx_dispatch_went[__rhx_dispatch_i]}" == timedout ]] && __rhx_dispatch_word=timedout
    __rhx_dispatch_line=unwatched
    for __rhx_dispatch_f in "${__rhx_dispatch_address[__rhx_dispatch_i]}" "hook://${__rhx_dispatch_trigg}" "${__rhx_dispatch_command[__rhx_dispatch_i]}" "${__rhx_dispatch_role[__rhx_dispatch_i]}" "${RHACHET_CLONE_SERIAL:-}" "${__rhx_dispatch_lacks[__rhx_dispatch_i]:-$__rhx_dispatch_cause}" "$__rhx_dispatch_word" "$(( (__rhx_dispatch_at - ${__rhx_dispatch_began[__rhx_dispatch_i]:-$__rhx_dispatch_at}) / 1000 ))"; do
      __rhx_dispatch_f="${__rhx_dispatch_f//%/%25}"
      __rhx_dispatch_line="${__rhx_dispatch_line}"$'\t'"${__rhx_dispatch_f//$'\t'/%09}"
    done
    __rhx_dispatch_owed="${__rhx_dispatch_owed}${__rhx_dispatch_line}"$'\n'
  done
  if [[ -n "$__rhx_dispatch_wd" ]]; then
    kill -USR1 "$__rhx_dispatch_wd" 2>/dev/null
    wait "$__rhx_dispatch_wd" 2>/dev/null
  fi
}

# .what = each rule that ran with no gate, put on record by one settler, once the verdict is out: no one waits on it
__rhx_dispatch_unwatched_told() {
  [[ -n "$__rhx_dispatch_owed" ]] || return 0
  "$__rhx_dispatch_aid" mech settle <<< "${__rhx_dispatch_owed%$'\n'}" > /dev/null 2>&1 &
}
