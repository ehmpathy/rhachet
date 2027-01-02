# .what = every rule's verdict → the one that claude reads, as claude merges separate hooks
# .why  = one process has one exit code and one stdout, so a block, a json decision, and a crash beside either each need
#         a way out that hides none of the others

__rhx_dispatch_functions+=(__rhx_dispatch_merged __rhx_dispatch_cures_asked __rhx_dispatch_tallied __rhx_dispatch_as_json_string __rhx_dispatch_trace_flush)

# .what = where a denial is ours: may this very call pass, since it only mends that guard? and if not, what would (F198)
# .note = once per event, of all such guards together: a cure of any one of them is enough, or two that are broken at
#   once would each deny the other's mend. with no answer, the denial stands
# .note = a plain command has no address till an init writes one, so one of its role stands in: else the denial of a
#   guard from before an upgrade would deny the very init that writes it
__rhx_dispatch_cures_asked() {
  __rhx_dispatch_lifted=0
  __rhx_dispatch_cured=''
  __rhx_dispatch_flags=()
  for (( __rhx_dispatch_i = 0; __rhx_dispatch_i < __rhx_dispatch_n; __rhx_dispatch_i++ )); do
    [[ -n "${__rhx_dispatch_ours[__rhx_dispatch_i]}" ]] || continue
    __rhx_dispatch_f="${__rhx_dispatch_address[__rhx_dispatch_i]}"
    [[ -z "$__rhx_dispatch_f" && "${__rhx_dispatch_role[__rhx_dispatch_i]}" == */* ]] && __rhx_dispatch_f="shell://repo=${__rhx_dispatch_role[__rhx_dispatch_i]%%/*}/role=${__rhx_dispatch_role[__rhx_dispatch_i]#*/}/call=00000000"
    [[ -n "$__rhx_dispatch_f" ]] && __rhx_dispatch_flags+=(--guard "${__rhx_dispatch_f}=${__rhx_dispatch_ours[__rhx_dispatch_i]}")
  done
  (( ${#__rhx_dispatch_flags[@]} > 0 )) && [[ -n "$__rhx_dispatch_aid" ]] || return 0
  [[ -n "${RHACHET_CLONE_SERIAL:-}" ]] && __rhx_dispatch_flags+=(--clone "$RHACHET_CLONE_SERIAL")
  __rhx_dispatch_said=$(timeout -s KILL "$__rhx_dispatch_aid_wait" "$__rhx_dispatch_aid" mech cures --trigg "hook://${__rhx_dispatch_trigg}" "${__rhx_dispatch_flags[@]}" < "${__rhx_dispatch_base}in" 2> /dev/null)
  case $? in
    0) __rhx_dispatch_lifted=1 ;;
    2) __rhx_dispatch_cured="${__rhx_dispatch_said}"$'\n' ;;
  esac
}

# .what = tally the verdicts, and route each rule's bytes by its own
__rhx_dispatch_tallied() {
  __rhx_dispatch_blocked=0
  __rhx_dispatch_crashed=0
  __rhx_dispatch_json=''
  __rhx_dispatch_json_rk=0
  __rhx_dispatch_stdout=''
  __rhx_dispatch_err_block=''
  __rhx_dispatch_by_block=''
  __rhx_dispatch_err_crash=''
  for (( __rhx_dispatch_i = 0; __rhx_dispatch_i < __rhx_dispatch_n; __rhx_dispatch_i++ )); do
    __rhx_dispatch_c="${__rhx_dispatch_code[__rhx_dispatch_i]}"
    __rhx_dispatch_o="${__rhx_dispatch_outs[__rhx_dispatch_i]}"
    __rhx_dispatch_e="${__rhx_dispatch_errs[__rhx_dispatch_i]}"
    __rhx_dispatch_nm="${__rhx_dispatch_path[__rhx_dispatch_i]:-${__rhx_dispatch_command[__rhx_dispatch_i]}}"
    if [[ -n "$__rhx_dispatch_trace" ]]; then
      __rhx_dispatch_w=''
      [[ -n "${__rhx_dispatch_ours[__rhx_dispatch_i]}" ]] && __rhx_dispatch_w=", no verdict of its own: ${__rhx_dispatch_ours[__rhx_dispatch_i]}"
      __rhx_dispatch_traced="${__rhx_dispatch_traced}hooks.dispatch[$$] ${__rhx_dispatch_event} · ran ${__rhx_dispatch_kind[__rhx_dispatch_i]}, exit ${__rhx_dispatch_c}${__rhx_dispatch_w} · ${__rhx_dispatch_nm}"$'\n'
    fi

    # this call only mends a guard that broke, so our denial in that guard's place is lifted, and no peer's
    [[ -n "${__rhx_dispatch_ours[__rhx_dispatch_i]}" && "$__rhx_dispatch_lifted" == 1 ]] && continue

    if (( __rhx_dispatch_c == 2 )); then
      __rhx_dispatch_blocked=1
      __rhx_dispatch_err_block="${__rhx_dispatch_err_block}${__rhx_dispatch_e}"

      # the detail of a refusal: what `mech admit` said of a marker, where `mech cures`, which says it too, gave no answer
      [[ "${__rhx_dispatch_ours[__rhx_dispatch_i]}" == 'refused '* && -z "$__rhx_dispatch_cured" ]] && __rhx_dispatch_err_block="${__rhx_dispatch_err_block}${__rhx_dispatch_told[__rhx_dispatch_i]:-}"
      __rhx_dispatch_by_block="${__rhx_dispatch_by_block}🪝 brain.hooks.dispatch ${__rhx_dispatch_event} blocked by ${__rhx_dispatch_nm}"$'\n'
    fi
    if (( __rhx_dispatch_c != 0 && __rhx_dispatch_c != 2 )); then
      (( __rhx_dispatch_crashed == 0 )) && __rhx_dispatch_crashed="$__rhx_dispatch_c"
      __rhx_dispatch_err_crash="${__rhx_dispatch_err_crash}${__rhx_dispatch_e}"
    fi
    if (( __rhx_dispatch_c == 0 )); then
      # a json decision is the whole of its rule's stdout. claude ranks the decisions of separate
      #   hooks deny > ask > allow, so the strongest is kept whole; of equal rank, the first
      __rhx_dispatch_t="${__rhx_dispatch_o#"${__rhx_dispatch_o%%[![:space:]]*}"}"
      if [[ "$__rhx_dispatch_t" == \{* ]]; then
        __rhx_dispatch_dc=''
        [[ "$__rhx_dispatch_o" =~ $__rhx_dispatch_re_decision ]] && __rhx_dispatch_dc="${BASH_REMATCH[2]}"
        [[ -z "$__rhx_dispatch_dc" && "$__rhx_dispatch_o" =~ $__rhx_dispatch_re_behavior ]] && __rhx_dispatch_dc="${BASH_REMATCH[1]}"
        __rhx_dispatch_rk=0
        case "$__rhx_dispatch_dc" in
          allow | approve) __rhx_dispatch_rk=1 ;;
          ask) __rhx_dispatch_rk=2 ;;
          deny | block) __rhx_dispatch_rk=3 ;;
        esac
        if [[ -z "$__rhx_dispatch_json" ]] || (( __rhx_dispatch_rk > __rhx_dispatch_json_rk )); then
          __rhx_dispatch_json="$__rhx_dispatch_o"
          __rhx_dispatch_json_rk="$__rhx_dispatch_rk"
        fi
      fi
      __rhx_dispatch_stdout="${__rhx_dispatch_stdout}${__rhx_dispatch_o}"
    fi
  done

  # a matcher that is no valid regex ran no rule; it reports as a crash, so the gap is never silent
  if [[ -n "$__rhx_dispatch_err_matcher" ]]; then
    __rhx_dispatch_err_crash="${__rhx_dispatch_err_crash}${__rhx_dispatch_err_matcher}"
    (( __rhx_dispatch_crashed == 0 )) && __rhx_dispatch_crashed=1
  fi
}

# .what = print the event's one verdict, and return the exit code it goes with
__rhx_dispatch_merged() {
  __rhx_dispatch_cures_asked
  __rhx_dispatch_tallied

  # a block wins: every blocker's stderr, in manifest order; a crash beside it follows, so a guard
  # that did not finish is never hidden behind another rule's block
  # .note = claude's label names the dispatcher, not the rule, so a tail line names each blocker's
  #   file; a refusal whose own text names no rule (e.g. "this command is not paved") stays traceable
  #   on a live seat, with no trace flag and no replay. each rule's own bytes above it are unchanged
  if (( __rhx_dispatch_blocked == 1 )); then
    printf '%s' "$__rhx_dispatch_err_block" >&2
    [[ -n "$__rhx_dispatch_cured" ]] && printf '%s' "$__rhx_dispatch_cured" >&2
    [[ -n "$__rhx_dispatch_err_crash" ]] && printf '%s' "$__rhx_dispatch_err_crash" >&2
    printf '%s' "$__rhx_dispatch_by_block" >&2
    __rhx_dispatch_trace_flush 2
    return 2
  fi

  # stdout that claude reads (a json decision; plain text on a context event) survives a crash beside it
  __rhx_dispatch_reads=0
  [[ -n "$__rhx_dispatch_json" ]] && __rhx_dispatch_reads=1
  case "$__rhx_dispatch_event" in
    SessionStart | UserPromptSubmit) [[ -n "$__rhx_dispatch_stdout" ]] && __rhx_dispatch_reads=1 ;;
  esac

  # a crash with no stdout claude reads: its stderr, its code — a non-block, as before
  if (( __rhx_dispatch_crashed != 0 && __rhx_dispatch_reads == 0 )); then
    printf '%s' "$__rhx_dispatch_err_crash" >&2
    __rhx_dispatch_trace_flush "$__rhx_dispatch_crashed"
    return "$__rhx_dispatch_crashed"
  fi

  # a crash beside stdout claude reads: the decision stands (exit 0), and the crash reaches the human
  # as the json `systemMessage`, since one process carries one exit code, never a decision and a crash
  [[ -n "$__rhx_dispatch_err_crash" ]] && printf '%s' "$__rhx_dispatch_err_crash" >&2
  if (( __rhx_dispatch_crashed != 0 )); then
    __rhx_dispatch_as_json_string "$__rhx_dispatch_err_crash"
    __rhx_dispatch_jsc="$__rhx_dispatch_js"
    # plain context becomes the json form of the same context, so it can carry the message beside it
    if [[ -z "$__rhx_dispatch_json" ]]; then
      __rhx_dispatch_as_json_string "$__rhx_dispatch_stdout"
      __rhx_dispatch_json="{\"hookSpecificOutput\":{\"hookEventName\":\"${__rhx_dispatch_event}\",\"additionalContext\":${__rhx_dispatch_js}}}"
    fi
    # a rule's own systemMessage is kept; the crash then shows on stderr alone
    if [[ "$__rhx_dispatch_json" != *'"systemMessage"'* ]]; then
      __rhx_dispatch_rest="${__rhx_dispatch_json#*\{}"
      __rhx_dispatch_t="${__rhx_dispatch_rest#"${__rhx_dispatch_rest%%[![:space:]]*}"}"
      __rhx_dispatch_sep=','
      [[ "$__rhx_dispatch_t" == \}* ]] && __rhx_dispatch_sep=''
      __rhx_dispatch_json="{\"systemMessage\":${__rhx_dispatch_jsc}${__rhx_dispatch_sep}${__rhx_dispatch_rest}"
    fi
  fi

  # the stdout claude reads: the json decision whole, else every rule's text in manifest order
  __rhx_dispatch_trace_flush 0
  if [[ -n "$__rhx_dispatch_json" ]]; then
    printf '%s' "$__rhx_dispatch_json"
    return 0
  fi
  printf '%s' "$__rhx_dispatch_stdout"
  return 0
}

# .what = a string as a json string literal, into __rhx_dispatch_js (a function, so no subshell fork)
__rhx_dispatch_as_json_string() {
  __rhx_dispatch_js="${1//\\/\\\\}"
  __rhx_dispatch_js="${__rhx_dispatch_js//\"/\\\"}"
  __rhx_dispatch_js="${__rhx_dispatch_js//$'\n'/\\n}"
  __rhx_dispatch_js="${__rhx_dispatch_js//$'\r'/\\r}"
  __rhx_dispatch_js="${__rhx_dispatch_js//$'\t'/\\t}"
  __rhx_dispatch_js="${__rhx_dispatch_js//$'\e'/\\u001b}"
  # json forbids every other raw control byte too; a rare text, so the scan runs only on a hit
  # .note = printf -v is a builtin, so the loop forks no process; a bash string has no NUL
  if [[ "$__rhx_dispatch_js" == *[$'\001'-$'\037']* ]]; then
    for __rhx_dispatch_cc in 001 002 003 004 005 006 007 010 013 014 016 017 020 021 022 023 024 025 026 027 030 031 032 034 035 036 037; do
      printf -v __rhx_dispatch_cb "\\$__rhx_dispatch_cc"
      printf -v __rhx_dispatch_cu '\\u%04x' $(( 8#$__rhx_dispatch_cc ))
      __rhx_dispatch_js="${__rhx_dispatch_js//"$__rhx_dispatch_cb"/$__rhx_dispatch_cu}"
    done
  fi
  __rhx_dispatch_js="\"${__rhx_dispatch_js}\""
}

# .what = append the trace lines, then this event's verdict line, to the trace file, if one is set
# .note = a trace file that cannot be written is skipped: the trace is a lens, never a guard
__rhx_dispatch_trace_flush() {
  [[ -z "$__rhx_dispatch_trace" ]] && return 0
  __rhx_dispatch_secs=''
  if [[ -n "$__rhx_dispatch_t0" && -n "${EPOCHREALTIME:-}" ]]; then
    __rhx_dispatch_us0="${__rhx_dispatch_t0//[.,]/}"
    __rhx_dispatch_us1="${EPOCHREALTIME//[.,]/}"
    __rhx_dispatch_usd=$(( 10#$__rhx_dispatch_us1 - 10#$__rhx_dispatch_us0 ))
    printf -v __rhx_dispatch_secs ', %d.%03ds' $(( __rhx_dispatch_usd / 1000000 )) $(( (__rhx_dispatch_usd / 1000) % 1000 ))
  fi
  __rhx_dispatch_sk=''
  (( __rhx_dispatch_skips > 0 )) && __rhx_dispatch_sk=", ${__rhx_dispatch_skips} skipped"
  { printf '%s' "$__rhx_dispatch_traced" "hooks.dispatch[$$] ${__rhx_dispatch_event} · ${__rhx_dispatch_n} ran${__rhx_dispatch_sk} · exit $1${__rhx_dispatch_secs}"$'\n' >> "$__rhx_dispatch_trace"; } 2> /dev/null
  return 0
}
