# .what = what rhachet itself has to tell a clone at a boot and at a stop, beside the words of this event's hooks
# .why  = `mech notices` finds it, and leaves it in files. we alone know what else the event says, and whether ours was
#         printed. so a notice counts as told, and one that is told once goes, only after that (F233)
#
# .note = the brain's part refuses a stop, as a hook of its own would. the person's part refuses none
# .note = with no answer in time, one line says that there was none: whatever is still so is told by the next stop (F414)

__rhx_dispatch_functions+=(__rhx_dispatch_tell_asked __rhx_dispatch_tell_begun __rhx_dispatch_is_json __rhx_dispatch_tell_heard __rhx_dispatch_tell_said __rhx_dispatch_tell_joined __rhx_dispatch_tell_over)

# .what = ask what there is to tell, into files of this event
# .note = its caller shuts stderr: bash itself writes a line there on a child that was killed
__rhx_dispatch_tell_asked() {
  timeout -s KILL "$__rhx_dispatch_aid_wait" "$__rhx_dispatch_aid" mech notices --trigg "hook://${__rhx_dispatch_trigg}" --into "${__rhx_dispatch_base}tell." --manifest "$__rhx_dispatch_manifest" ${RHACHET_CLONE_SERIAL:+--clone "$RHACHET_CLONE_SERIAL"} < "${__rhx_dispatch_base}in" > /dev/null 2>&1
}

# .what = at a boot, ask it beside the hooks, so that no one waits on it by itself
# .note = a `-p` clone has one prompt and gives one answer, so it is told naught, and takes no notice away (F241)
__rhx_dispatch_tell_begun() {
  __rhx_dispatch_tells=0
  __rhx_dispatch_tell_pid=''
  __rhx_dispatch_tell_brain=''
  __rhx_dispatch_tell_person=''
  __rhx_dispatch_tell_part=none
  [[ "$__rhx_dispatch_event" == SessionStart || "$__rhx_dispatch_event" == Stop ]] || return 0
  [[ -n "$__rhx_dispatch_aid" && -z "${RHACHET_CLONE_LEAF:-}" ]] || return 0
  __rhx_dispatch_tells=1
  [[ "$__rhx_dispatch_event" == SessionStart ]] || return 0
  { __rhx_dispatch_tell_asked; } 2> /dev/null &
  __rhx_dispatch_tell_pid=$!
}

# .what = did the rule at `i` answer in json?
__rhx_dispatch_is_json() {
  (( __rhx_dispatch_code[__rhx_dispatch_i] == 0 )) || return 1
  __rhx_dispatch_t="${__rhx_dispatch_outs[__rhx_dispatch_i]#"${__rhx_dispatch_outs[__rhx_dispatch_i]%%[![:space:]]*}"}"
  [[ "$__rhx_dispatch_t" == \{* ]]
}

# .what = what there is to tell, once each verdict is there; the brain's part joins them as one more
__rhx_dispatch_tell_heard() {
  (( __rhx_dispatch_tells == 1 )) || return 0
  if [[ -n "$__rhx_dispatch_tell_pid" ]]; then
    wait "$__rhx_dispatch_tell_pid" 2> /dev/null
  else
    # a strike of this very stop is written by the time its gate, and its settler, say no more (F248)
    for (( __rhx_dispatch_i = 0; __rhx_dispatch_i < __rhx_dispatch_n; __rhx_dispatch_i++ )); do
      [[ -n "${__rhx_dispatch_hears[__rhx_dispatch_i]:-}" ]] || continue
      __rhx_dispatch_now
      __rhx_dispatch_left=$(( __rhx_dispatch_until - __rhx_dispatch_at ))
      (( __rhx_dispatch_left > 1000 )) || __rhx_dispatch_left=1000
      printf -v __rhx_dispatch_left '%d.%06d' $(( __rhx_dispatch_left / 1000000 )) $(( __rhx_dispatch_left % 1000000 ))
      IFS= read -r -d '' -t "$__rhx_dispatch_left" -u "${__rhx_dispatch_hears[__rhx_dispatch_i]}" __rhx_dispatch_word
    done
    { __rhx_dispatch_tell_asked; } 2> /dev/null
  fi

  # what it did not finish is no word of it, and is not told. that it didn't is, and counts as no notice
  __rhx_dispatch_rs=$?
  if (( __rhx_dispatch_rs != 0 )); then
    __rhx_dispatch_tells=0
    __rhx_dispatch_word="ended with exit ${__rhx_dispatch_rs}"
    (( __rhx_dispatch_rs == 137 )) && __rhx_dispatch_word="was killed, as it is after ${__rhx_dispatch_aid_wait}s"
    __rhx_dispatch_word="👉 no one knows what the mechs here had to tell, since the program that looks for it ${__rhx_dispatch_word}. each budget binds as ever, and the next stop looks again"$'\n'
    if [[ "$__rhx_dispatch_event" == SessionStart ]]; then
      __rhx_dispatch_tell_brain="$__rhx_dispatch_word"
    else
      __rhx_dispatch_tell_person="$__rhx_dispatch_word"

      # `mech words` reads it from there
      { printf '%s' "$__rhx_dispatch_word" > "${__rhx_dispatch_base}tell.person"; } 2> /dev/null
    fi
  else
    [[ -f "${__rhx_dispatch_base}tell.brain" ]] && IFS= read -r -d '' __rhx_dispatch_tell_brain < "${__rhx_dispatch_base}tell.brain"
    [[ -f "${__rhx_dispatch_base}tell.person" ]] && IFS= read -r -d '' __rhx_dispatch_tell_person < "${__rhx_dispatch_base}tell.person"
  fi
  [[ -n "$__rhx_dispatch_tell_brain" ]] || return 0

  # at a boot a hook's json is all that claude reads, so ours waits for the first stop
  if [[ "$__rhx_dispatch_event" == SessionStart ]]; then
    for (( __rhx_dispatch_i = 0; __rhx_dispatch_i < __rhx_dispatch_n; __rhx_dispatch_i++ )); do
      __rhx_dispatch_is_json || continue
      __rhx_dispatch_tells=0
      return 0
    done
  fi
  __rhx_dispatch_i="$__rhx_dispatch_n"
  __rhx_dispatch_kind[__rhx_dispatch_i]=notices
  __rhx_dispatch_path[__rhx_dispatch_i]=''
  __rhx_dispatch_command[__rhx_dispatch_i]='the notices of rhachet'
  __rhx_dispatch_address[__rhx_dispatch_i]=''
  __rhx_dispatch_ours[__rhx_dispatch_i]=''
  __rhx_dispatch_code[__rhx_dispatch_i]=0
  __rhx_dispatch_outs[__rhx_dispatch_i]="$__rhx_dispatch_tell_brain"
  __rhx_dispatch_errs[__rhx_dispatch_i]=''
  if [[ "$__rhx_dispatch_event" == Stop ]]; then
    __rhx_dispatch_code[__rhx_dispatch_i]=2
    __rhx_dispatch_outs[__rhx_dispatch_i]=''
    __rhx_dispatch_errs[__rhx_dispatch_i]="$__rhx_dispatch_tell_brain"
  fi
  __rhx_dispatch_n=$(( __rhx_dispatch_n + 1 ))
}

# .what = print the event's one verdict, ours in it, and return its exit code
__rhx_dispatch_tell_said() {
  __rhx_dispatch_tell_joined && return 0
  __rhx_dispatch_merged
  __rhx_dispatch_exit=$?

  # a boot that a hook refused shows that hook's words alone
  __rhx_dispatch_tell_part=whole
  [[ -n "$__rhx_dispatch_tell_person" ]] && __rhx_dispatch_tell_part=brain
  [[ "$__rhx_dispatch_event" == SessionStart && "$__rhx_dispatch_blocked" == 1 ]] && __rhx_dispatch_tell_part=none
  return "$__rhx_dispatch_exit"
}

# .what = say a stop as one json, where a word for the person, or a hook's own json, stands beside any other word;
#         1 where the merge can say it as ever, or where no one could join them
__rhx_dispatch_tell_joined() {
  [[ "$__rhx_dispatch_event" == Stop && -n "$__rhx_dispatch_aid" ]] || return 1
  __rhx_dispatch_flags=()
  __rhx_dispatch_words=0
  for (( __rhx_dispatch_i = 0; __rhx_dispatch_i < __rhx_dispatch_n; __rhx_dispatch_i++ )); do
    (( __rhx_dispatch_code[__rhx_dispatch_i] == 0 )) || { __rhx_dispatch_words=1; continue; }
    __rhx_dispatch_is_json && __rhx_dispatch_flags+=(--json "${__rhx_dispatch_base}${__rhx_dispatch_i}.out")
  done
  [[ -n "$__rhx_dispatch_err_matcher" ]] && __rhx_dispatch_words=1

  # the person's word alone needs no program: it is the one field
  if [[ -n "$__rhx_dispatch_tell_person" ]] && (( __rhx_dispatch_words == 0 && ${#__rhx_dispatch_flags[@]} == 0 )); then
    __rhx_dispatch_as_json_string "$__rhx_dispatch_tell_person"
    __rhx_dispatch_lifted=0
    __rhx_dispatch_tallied
    __rhx_dispatch_trace_flush 0
    printf '%s' "{\"systemMessage\":${__rhx_dispatch_js}}"
    __rhx_dispatch_tell_part=whole
    return 0
  fi

  # one json by itself, or refusals and crashes with no json, are the merge's
  if [[ -z "$__rhx_dispatch_tell_person" ]]; then
    (( ${#__rhx_dispatch_flags[@]} == 0 )) && return 1
    (( ${#__rhx_dispatch_flags[@]} == 2 && __rhx_dispatch_words == 0 )) && return 1
  fi
  __rhx_dispatch_word="$__rhx_dispatch_traced"
  __rhx_dispatch_lifted=0
  __rhx_dispatch_cured=''
  __rhx_dispatch_tallied
  [[ -n "$__rhx_dispatch_tell_person" ]] && __rhx_dispatch_flags+=(--person "${__rhx_dispatch_base}tell.person")

  # with no file of the refusals, a json would let the stop pass, so then no one is asked
  __rhx_dispatch_said=''
  if { printf '%s' "${__rhx_dispatch_err_block}${__rhx_dispatch_by_block}" > "${__rhx_dispatch_base}tell.refused" && printf '%s' "$__rhx_dispatch_err_crash" > "${__rhx_dispatch_base}tell.crashed"; } 2> /dev/null; then
    __rhx_dispatch_said=$(timeout -s KILL "$__rhx_dispatch_aid_wait" "$__rhx_dispatch_aid" mech words --refused "${__rhx_dispatch_base}tell.refused" --crashed "${__rhx_dispatch_base}tell.crashed" "${__rhx_dispatch_flags[@]}" < /dev/null 2> /dev/null) || __rhx_dispatch_said=''
  fi
  if [[ "$__rhx_dispatch_said" == \{*\} ]]; then
    __rhx_dispatch_trace_flush 0
    printf '%s' "$__rhx_dispatch_said"
    __rhx_dispatch_tell_part=whole
    return 0
  fi

  # no one could join them: a refusal goes out by its exit code, and the person's word waits
  __rhx_dispatch_traced="$__rhx_dispatch_word"
  return 1
}

# .what = once the words are out: take away what is told once, and set down what this turn was told
__rhx_dispatch_tell_over() {
  (( __rhx_dispatch_tells == 1 )) && [[ "$__rhx_dispatch_tell_part" != none && -f "${__rhx_dispatch_base}tell.after" ]] || return 0
  __rhx_dispatch_flags=()
  while IFS=$'\t' read -r __rhx_dispatch_word __rhx_dispatch_w __rhx_dispatch_f __rhx_dispatch_t; do
    case "${__rhx_dispatch_word} ${__rhx_dispatch_w}" in
      'rm brain') __rhx_dispatch_flags+=("$__rhx_dispatch_f") ;;
      'rm person') [[ "$__rhx_dispatch_tell_part" == whole ]] && __rhx_dispatch_flags+=("$__rhx_dispatch_f") ;;
      "mv ${__rhx_dispatch_tell_part}") mv -f -- "$__rhx_dispatch_f" "$__rhx_dispatch_t" 2> /dev/null ;;
    esac
  done < "${__rhx_dispatch_base}tell.after"
  (( ${#__rhx_dispatch_flags[@]} == 0 )) || rm -f -- "${__rhx_dispatch_flags[@]}" 2> /dev/null
}
