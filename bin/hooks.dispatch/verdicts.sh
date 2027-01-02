# .what = each rule's outcome → its verdict: its exit code as claude reads it, its output, and whether a denial is its own
# .why  = a guard that never got to say no can't be read as a yes. but such a denial is ours, so a clone must be let
#         through to mend that guard, where a guard's own no is always obeyed (`[i016]`)

__rhx_dispatch_functions+=(__rhx_dispatch_verdicts __rhx_dispatch_verdict __rhx_dispatch_verdict_ended __rhx_dispatch_verdict_ours __rhx_dispatch_verdict_skipped __rhx_dispatch_verdict_struck __rhx_dispatch_verdict_in_one_line __rhx_dispatch_verdict_framed)

# a json decision, in a rule's own output
__rhx_dispatch_re_decision='"(permissionDecision|decision)"[[:space:]]*:[[:space:]]*"(deny|block|ask|allow|approve)"'
# a PermissionRequest decision is an object: `"decision":{"behavior":"allow"}`
__rhx_dispatch_re_behavior='"behavior"[[:space:]]*:[[:space:]]*"(deny|ask|allow)"'
# an exit 2 that is a crash: our own word for one, or bash's own, at the head of a line (F207)
__rhx_dispatch_re_crash=$'(^|\n)(💥 MalfunctionError|[^[:space:]]+: line [0-9]+: )'
# an exit 2 of `rhx` itself, that found no such file of a role, or found two: `RUN_LACK_OPENERS` (F231)
__rhx_dispatch_re_lack='ConstraintError: (no (skill|init) "[^"]+" found|multiple (skills|inits) found for "[^"]+")'

# .what = the verdict of every rule, in manifest order
__rhx_dispatch_verdicts() {
  # bun paints console.error red when FORCE_COLOR is set, or stderr is a tty, and NO_COLOR is not
  __rhx_dispatch_r0=''
  __rhx_dispatch_r1=''
  if [[ -z "${NO_COLOR:-}" ]]; then
    if [[ -n "${FORCE_COLOR:-}" && "${FORCE_COLOR}" != 0 && "${FORCE_COLOR}" != false ]] || [[ -t 2 ]]; then
      __rhx_dispatch_r0=$'\e[0m\e[31m'
      __rhx_dispatch_r1=$'\e[0m'
    fi
  fi
  for (( __rhx_dispatch_i = 0; __rhx_dispatch_i < __rhx_dispatch_n; __rhx_dispatch_i++ )); do
    __rhx_dispatch_verdict
    __rhx_dispatch_code[__rhx_dispatch_i]="$__rhx_dispatch_c"
    __rhx_dispatch_outs[__rhx_dispatch_i]="$__rhx_dispatch_o"
    __rhx_dispatch_errs[__rhx_dispatch_i]="$__rhx_dispatch_e"
    __rhx_dispatch_ours[__rhx_dispatch_i]="$__rhx_dispatch_u"
  done
}

# .what = the verdict of the rule at `i`: its code into c, its output into o and e, and into u how it went, where it is
#         a guard whose denial is ours
__rhx_dispatch_verdict() {
  __rhx_dispatch_o=''
  __rhx_dispatch_e=''
  __rhx_dispatch_u=''
  __rhx_dispatch_c="${__rhx_dispatch_code[__rhx_dispatch_i]:-1}"
  __rhx_dispatch_fr="${__rhx_dispatch_frame[__rhx_dispatch_i]}"
  __rhx_dispatch_w="${__rhx_dispatch_went[__rhx_dispatch_i]:-ended}"

  # the rule as a notice names it: its file, else its command in backticks, so `exit 3` reads as
  #   the rule and never as a second exit code
  __rhx_dispatch_nm="${__rhx_dispatch_path[__rhx_dispatch_i]}"
  [[ -n "$__rhx_dispatch_nm" ]] || __rhx_dispatch_nm="\`${__rhx_dispatch_command[__rhx_dispatch_i]}\`"

  # a rule whose output files could not be created never ran: it reads as a refusal, never an allow
  if [[ -f "${__rhx_dispatch_base}${__rhx_dispatch_i}.out" && -f "${__rhx_dispatch_base}${__rhx_dispatch_i}.err" ]]; then
    IFS= read -r -d '' __rhx_dispatch_o < "${__rhx_dispatch_base}${__rhx_dispatch_i}.out"
    IFS= read -r -d '' __rhx_dispatch_e < "${__rhx_dispatch_base}${__rhx_dispatch_i}.err"
  elif [[ "$__rhx_dispatch_w" != 'refused '* ]]; then
    __rhx_dispatch_c=2
    __rhx_dispatch_e="✋ ConstraintError: hook dispatch cannot create the per-call files of a rule (${__rhx_dispatch_nm}); point TMPDIR at a dir this person owns and can write"$'\n'
    return 0
  fi

  # an `rhx` inside it that we stopped says so in its private dir, whatever the shell line ends with, or hides (F263)
  __rhx_dispatch_inner=0
  if [[ -n "${__rhx_dispatch_dir[__rhx_dispatch_i]:-}" && -s "${__rhx_dispatch_dir[__rhx_dispatch_i]}/stopped" ]] && [[ "$__rhx_dispatch_w" == ended || "$__rhx_dispatch_w" == timedout ]]; then
    IFS= read -r __rhx_dispatch_w < "${__rhx_dispatch_dir[__rhx_dispatch_i]}/stopped"
    __rhx_dispatch_inner=1
  fi

  # a hook that can deny no tool call, and was turned away, is a skip and no fault
  if [[ "$__rhx_dispatch_w" == 'refused '* && "$__rhx_dispatch_event" != PreToolUse ]]; then
    __rhx_dispatch_verdict_skipped
    return 0
  fi

  # one that broke a budget of its own is struck, and a stop tells that whole. each such key has a dot in it, where a
  #   full share, or an interrupt, strikes no one, so no stop speaks of those
  if [[ "$__rhx_dispatch_w" == 'cancelled '*.* && "$__rhx_dispatch_event" != PreToolUse ]]; then
    __rhx_dispatch_verdict_struck
    return 0
  fi

  case "$__rhx_dispatch_w" in
    ended) __rhx_dispatch_verdict_ended ;;
    timedout)
      # a role that declares it under `triggs` has a guard that fails closed; one of the old form passes, as ever (F158)
      if [[ "$__rhx_dispatch_event" == PreToolUse && "${__rhx_dispatch_form[__rhx_dispatch_i]}" == triggs ]]; then
        __rhx_dispatch_verdict_ours timedout 'its time ran out'
      elif [[ "${__rhx_dispatch_form[__rhx_dispatch_i]}" == triggs ]]; then
        __rhx_dispatch_c=124
        __rhx_dispatch_e="${__rhx_dispatch_e}💥 MalfunctionError: hook rule timed out after ${__rhx_dispatch_span}s (${__rhx_dispatch_nm})"$'\n'"   └─ solve = find why the rule hangs, or give it a longer \`time.wall\`, then run \`npx rhx init\`"$'\n'
      # a rule that was sent TERM counts as timed out, whatever code it then exits with: a rule's own EXIT trap
      #   can turn the TERM into an exit 2, and claude reads a timed-out hook as a non-block whatever it exits.
      #   a rule that exits 0 keeps its verdict
      elif (( __rhx_dispatch_c != 0 )); then
        __rhx_dispatch_c=124
        __rhx_dispatch_e="${__rhx_dispatch_e}💥 MalfunctionError: hook rule timed out after ${__rhx_dispatch_timeout[__rhx_dispatch_i]}s (${__rhx_dispatch_nm})"$'\n'"   └─ solve = find why the rule hangs, or raise the timeout its role declares"$'\n'
      fi
      ;;
    *)
      # a budget, a quarantine, a width with no room, or a gate that died
      __rhx_dispatch_y="${__rhx_dispatch_w#* }"
      case "$__rhx_dispatch_w" in
        'cancelled interrupted') __rhx_dispatch_y='it was interrupted' ;;
        'cancelled '*) __rhx_dispatch_y="it went past its budget, \`${__rhx_dispatch_y}\`" ;;
        'refused quarantined') __rhx_dispatch_y='it is quarantined' ;;
        'refused '*) __rhx_dispatch_y="it found no room, \`${__rhx_dispatch_y}\`" ;;
        *) __rhx_dispatch_y='its gate died' ;;
      esac
      if [[ "$__rhx_dispatch_event" == PreToolUse && ( "$__rhx_dispatch_w" != lost || "${__rhx_dispatch_form[__rhx_dispatch_i]}" == triggs ) ]]; then
        __rhx_dispatch_verdict_ours "$__rhx_dispatch_w" "$__rhx_dispatch_y"
      else
        __rhx_dispatch_c=1
        [[ "$__rhx_dispatch_w" == 'cancelled '* ]] && __rhx_dispatch_c=201
        __rhx_dispatch_e="${__rhx_dispatch_e}${__rhx_dispatch_told[__rhx_dispatch_i]:-"💥 MalfunctionError: hook rule was not done (${__rhx_dispatch_nm})"$'\n'"   └─ reason = ${__rhx_dispatch_y}"$'\n'}"
      fi
      ;;
  esac
  __rhx_dispatch_verdict_framed
}

# .what = a plain hook that was skipped: one line, which names it, why, and, for a quarantine, the command that lifts it
# .note = the line is the same with a gate and with none, and has no frame of rhx's ahead, since naught of it ran
# .note = a shell line whose `rhx` was turned away did run, so its own words go ahead. the marker is of a skill we have no
#   address of here, so that line says where its lift is found
__rhx_dispatch_verdict_skipped() {
  __rhx_dispatch_c=1
  case "$__rhx_dispatch_w" in
    'refused quarantined') __rhx_dispatch_y='it is quarantined' ;;
    'refused skill-full') __rhx_dispatch_y='its skill is full, and no room came up in time' ;;
    'refused role-full') __rhx_dispatch_y='its role is full, and no room came up in time' ;;
    'refused repo-full') __rhx_dispatch_y='this repo is full, and no room came up in time' ;;
    *) __rhx_dispatch_y="it was turned away, \`${__rhx_dispatch_w#refused }\`" ;;
  esac
  __rhx_dispatch_t='no one is struck'
  if [[ "$__rhx_dispatch_w" == 'refused quarantined' ]]; then
    __rhx_dispatch_t="\`rhx roles mech quarantine get\` has the command that lifts it"
    if [[ "$__rhx_dispatch_inner" == 0 ]]; then
      __rhx_dispatch_t='it was lifted since, so the next one runs'
      if __rhx_dispatch_has_marker; then
        __rhx_dispatch_marker_lift
        __rhx_dispatch_t="once its reason is gone, lift it with \`${__rhx_dispatch_mv}\`"
      fi
    fi
  fi
  __rhx_dispatch_verdict_in_one_line skipped
}

# .what = a plain hook that a budget of its own ended: one line, as where a hook times out, which names it and the key (F238)
# .note = its strike, and its fix, are the notice's, at this very stop or the next one. what its settler wrote is left
#   out here, since a stop would else say each twice. a stop points to no stop: whoever reads it is at one
__rhx_dispatch_verdict_struck() {
  __rhx_dispatch_c=201
  __rhx_dispatch_y="it went past its budget, \`${__rhx_dispatch_w#cancelled }\`"
  __rhx_dispatch_t='the rest is told at a stop'
  [[ "$__rhx_dispatch_event" == Stop ]] && __rhx_dispatch_t=''
  __rhx_dispatch_verdict_in_one_line cancelled
}

# .what = what we did to a plain hook ($1), as one line behind its own words: why is in y, and what comes of it, if any, in t
__rhx_dispatch_verdict_in_one_line() {
  __rhx_dispatch_f="$__rhx_dispatch_nm"
  [[ "$__rhx_dispatch_inner" == 1 ]] && __rhx_dispatch_f="a skill that ${__rhx_dispatch_nm} calls"
  [[ -z "$__rhx_dispatch_e" || "$__rhx_dispatch_e" == *$'\n' ]] || __rhx_dispatch_e="${__rhx_dispatch_e}"$'\n'
  __rhx_dispatch_e="${__rhx_dispatch_e}🪝 brain.hooks.dispatch $1 ${__rhx_dispatch_f} on hook://${__rhx_dispatch_trigg}, since ${__rhx_dispatch_y}${__rhx_dispatch_t:+ · ${__rhx_dispatch_t}}"$'\n'
}

# .what = a rule that ended by itself: its own word, save a guard that crashed, whose denial is ours
# .note = a keeper's words come by way of the journal, which may drop some. no reason at all may be one it dropped (F249)
__rhx_dispatch_verdict_ended() {
  if (( __rhx_dispatch_c == 2 )) && [[ -z "${__rhx_dispatch_e//[[:space:]]/}" && -f "${__rhx_dispatch_base}${__rhx_dispatch_i}.keeps" ]]; then
    __rhx_dispatch_e="✋ ConstraintError: a keeper refused, and its reason may have been lost (${__rhx_dispatch_nm})"$'\n'"   ├─ reason = no word of it came back from the journal"$'\n'"   └─ solve = run the rule alone with this event's payload on stdin, to see its reason"$'\n'
  fi
  [[ "$__rhx_dispatch_event" == PreToolUse ]] || return 0
  (( __rhx_dispatch_c == 0 )) && return 0

  # a no of its own, or a crash that ends in the same code
  if (( __rhx_dispatch_c == 2 )); then
    if [[ "$__rhx_dispatch_e" =~ $__rhx_dispatch_re_lack ]]; then
      __rhx_dispatch_verdict_ours broke 'its skill was not found'
    elif [[ "$__rhx_dispatch_e" =~ $__rhx_dispatch_re_crash ]]; then
      __rhx_dispatch_verdict_ours broke 'it crashed'
    fi
    return 0
  fi

  # any other end is no verdict. under `hooks.onBrain` it passes, as ever (F158)
  [[ "${__rhx_dispatch_form[__rhx_dispatch_i]}" == triggs ]] && __rhx_dispatch_verdict_ours broke "it crashed, exit ${__rhx_dispatch_c}"
  return 0
}

# .what = deny this call in a guard's place: how it went ($1), and why in plain words ($2)
__rhx_dispatch_verdict_ours() {
  __rhx_dispatch_c=2
  __rhx_dispatch_u="$1"

  # the guard's own words, and then our denial
  [[ -z "$__rhx_dispatch_e" || "$__rhx_dispatch_e" == *$'\n' ]] || __rhx_dispatch_e="${__rhx_dispatch_e}"$'\n'
  __rhx_dispatch_e="${__rhx_dispatch_e}✋ ConstraintError: guard gave no verdict, so this call is denied (${__rhx_dispatch_nm})"$'\n'"   └─ reason = $2"$'\n'

  # the detail is behind it: of a cancel, what its settler said. of a refusal, `mech cures` says more, so the merge has it
  [[ "$1" == 'refused '* ]] || __rhx_dispatch_e="${__rhx_dispatch_e}${__rhx_dispatch_told[__rhx_dispatch_i]:-}"
  [[ "$__rhx_dispatch_e" == *$'\n' ]] || __rhx_dispatch_e="${__rhx_dispatch_e}"$'\n'
}

# .what = the output of the rule at `i` as rhx printed it: its frame ahead, and its stderr only where it failed
__rhx_dispatch_verdict_framed() {
  # a crash that wrote no stderr names its rule: claude labels the dispatcher, not the rule, so a
  #   silent crash would read as a blank line from no one (an rhx rule's frame already names it)
  if (( __rhx_dispatch_c != 0 && __rhx_dispatch_c != 2 )) && [[ -z "$__rhx_dispatch_fr" && -z "${__rhx_dispatch_e//[[:space:]]/}" ]]; then
    __rhx_dispatch_e="💥 MalfunctionError: hook rule exited ${__rhx_dispatch_c} with no stderr (${__rhx_dispatch_nm})"$'\n'"   └─ solve = run the rule alone with this event's payload on stdin, to see why it exits ${__rhx_dispatch_c}"$'\n'
  fi
  [[ -n "$__rhx_dispatch_fr" ]] || return 0

  # a json decision goes on as its rule wrote it: with a frame ahead it is no json, and claude reads no word of it (F222)
  __rhx_dispatch_t="${__rhx_dispatch_o#"${__rhx_dispatch_o%%[![:space:]]*}"}"
  if (( __rhx_dispatch_c == 0 )) && [[ "$__rhx_dispatch_t" == \{* ]] && [[ "$__rhx_dispatch_o" =~ $__rhx_dispatch_re_decision || "$__rhx_dispatch_o" =~ $__rhx_dispatch_re_behavior ]]; then
    __rhx_dispatch_e=''
    return 0
  fi

  # so does a word for the person, save on the two events whose plain text claude reads: there one json would take the
  #   place of every peer's text
  if (( __rhx_dispatch_c == 0 )) && [[ "$__rhx_dispatch_event" != SessionStart && "$__rhx_dispatch_event" != UserPromptSubmit && "$__rhx_dispatch_t" == \{* && "$__rhx_dispatch_o" == *'"systemMessage"'* ]]; then
    __rhx_dispatch_e=''
    return 0
  fi

  __rhx_dispatch_o=$'\n'"${__rhx_dispatch_fr}"$'\n\n'"${__rhx_dispatch_o}"
  if (( __rhx_dispatch_c == 0 )); then
    __rhx_dispatch_e=''
    return 0
  fi
  __rhx_dispatch_t="${__rhx_dispatch_e#"${__rhx_dispatch_e%%[![:space:]]*}"}"
  __rhx_dispatch_t="${__rhx_dispatch_t%"${__rhx_dispatch_t##*[![:space:]]}"}"
  __rhx_dispatch_st='   └─ 💥 failed with an error'
  (( __rhx_dispatch_c == 2 )) && __rhx_dispatch_st='   └─ ✋ blocked by constraints'
  # each line rhx wrote via console.error, which bun paints red where it paints color
  __rhx_dispatch_e="${__rhx_dispatch_r0}${__rhx_dispatch_r1}"$'\n'
  __rhx_dispatch_e="${__rhx_dispatch_e}${__rhx_dispatch_r0}${__rhx_dispatch_fr}${__rhx_dispatch_r1}"$'\n'
  __rhx_dispatch_e="${__rhx_dispatch_e}${__rhx_dispatch_r0}${__rhx_dispatch_st}${__rhx_dispatch_r1}"$'\n'
  __rhx_dispatch_e="${__rhx_dispatch_e}${__rhx_dispatch_r0}${__rhx_dispatch_r1}"$'\n'
  [[ -n "$__rhx_dispatch_t" ]] && __rhx_dispatch_e="${__rhx_dispatch_e}${__rhx_dispatch_r0}${__rhx_dispatch_t}${__rhx_dispatch_r1}"$'\n'
  return 0
}
