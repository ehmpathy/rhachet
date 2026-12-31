# .what = which rules this event has, from the manifest: each one's fields, where its role declared it, and the address
#         its invocation goes by
# .why  = whatever comes after reads the manifest no more, so a misread line is caught in one place
#
# .note = read in by hooks.dispatch.sh. each name of ours opens with `__rhx_dispatch_`, and each function is in the
#   list below, so a rule that is sourced sees none of them

__rhx_dispatch_functions+=(__rhx_dispatch_rules_read __rhx_dispatch_rule_named __rhx_dispatch_segment)

# .what = select the rules that fit this event and its matcher, in manifest order, and the span the event has
__rhx_dispatch_rules_read() {
  __rhx_dispatch_n=0
  __rhx_dispatch_skips=0
  __rhx_dispatch_err_matcher=''
  __rhx_dispatch_us=$'\x1f'
  __rhx_dispatch_ln=0
  __rhx_dispatch_above=''

  # the slowest timeout among this event's lines, and never less than this: `hookFloor`
  __rhx_dispatch_span=60
  while IFS="$__rhx_dispatch_us" read -r __rhx_dispatch_f_event __rhx_dispatch_f_matcher __rhx_dispatch_f_timeout __rhx_dispatch_f_author __rhx_dispatch_f_kind __rhx_dispatch_f_path __rhx_dispatch_f_frame __rhx_dispatch_f_args __rhx_dispatch_f_command __rhx_dispatch_f_when __rhx_dispatch_f_extra || [[ -n "$__rhx_dispatch_f_event" ]]; do
    # the manifest line number, so a refusal names the row to fix
    __rhx_dispatch_ln=$(( __rhx_dispatch_ln + 1 ))
    if [[ "$__rhx_dispatch_f_event" == \#* ]]; then
      __rhx_dispatch_above="$__rhx_dispatch_f_event"
      continue
    fi
    __rhx_dispatch_f_label="$__rhx_dispatch_above"
    __rhx_dispatch_above=''
    [[ -z "$__rhx_dispatch_f_event" ]] && continue

    # fail closed on a merge conflict left in the tracked manifest: both sides' rows would run
    case "$__rhx_dispatch_f_event" in
      '<<<<<<<'* | '|||||||'* | '======='* | '>>>>>>>'*)
        printf '%s\n' "✋ ConstraintError: hook dispatch manifest holds an unresolved merge conflict" >&2
        printf '%s\n' "   ├─ manifest = ${__rhx_dispatch_manifest}" >&2
        printf '%s\n' "   └─ fix = take either side, then run \`npx rhx init --hooks\` to rewrite it from the roles" >&2
        exit "$__rhx_dispatch_refuse"
        ;;
    esac
    [[ "$__rhx_dispatch_f_event" != "$__rhx_dispatch_event" ]] && continue

    # fail closed on a row this file cannot run as written (a truncated row, a row of more fields
    #   than v1 declares, an unknown kind): an empty command would run as `sh -c ''` and allow,
    #   and a long row would misread its fields, so a misread guard is never run
    __rhx_dispatch_why='it has no command (a truncated row)'
    case "$__rhx_dispatch_f_kind" in
      rhx-skill | rhx-init | shell | exec | foreign) ;;
      *)
        __rhx_dispatch_f_command=''
        [[ -n "$__rhx_dispatch_f_kind" ]] && __rhx_dispatch_why='its kind is unknown'
        ;;
    esac
    [[ -n "$__rhx_dispatch_f_extra" ]] && __rhx_dispatch_f_command='' __rhx_dispatch_why='it holds more fields than v1 declares'
    if [[ -z "$__rhx_dispatch_f_command" ]]; then
      printf '%s\n' "✋ ConstraintError: hook dispatch manifest row is malformed" >&2
      printf '%s\n' "   ├─ manifest = ${__rhx_dispatch_manifest}" >&2
      printf '%s\n' "   ├─ line = ${__rhx_dispatch_ln}" >&2
      printf '%s\n' "   ├─ why = ${__rhx_dispatch_why}" >&2
      printf '%s\n' "   ├─ event = ${__rhx_dispatch_f_event}" >&2
      printf '%s\n' "   ├─ kind = ${__rhx_dispatch_f_kind:-(none)}" >&2
      printf '%s\n' "   └─ fix = run \`npx rhx init --hooks\` to rewrite it" >&2
      exit "$__rhx_dispatch_refuse"
    fi

    # a rule that this call doesn't fit counts too: the span is the event's, as claude was told of it
    [[ "$__rhx_dispatch_f_timeout" =~ ^[1-9][0-9]*$ ]] && (( __rhx_dispatch_f_timeout > __rhx_dispatch_span )) && __rhx_dispatch_span="$__rhx_dispatch_f_timeout"

    # match by claude's matcher grammar: `*` or empty = all; letters, digits, `_`, `|`, `,` = an exact list; else an unanchored regex
    __rhx_dispatch_mk=regex
    [[ -z "$__rhx_dispatch_f_matcher" || "$__rhx_dispatch_f_matcher" == '*' || -z "$__rhx_dispatch_keyname" ]] && __rhx_dispatch_mk=all
    [[ "$__rhx_dispatch_mk" == regex && "$__rhx_dispatch_f_matcher" =~ ^[A-Za-z0-9_|,]+$ ]] && __rhx_dispatch_mk=list
    __rhx_dispatch_fit=0
    case "$__rhx_dispatch_mk" in
      all) __rhx_dispatch_fit=1 ;;
      list)
        case "|${__rhx_dispatch_f_matcher//,/|}|" in
          *"|${__rhx_dispatch_key}|"*) __rhx_dispatch_fit=1 ;;
        esac
        ;;
      regex)
        # a regex bash cannot parse returns 2: the rule cannot be matched, so it is named, never skipped quietly
        [[ "$__rhx_dispatch_key" =~ $__rhx_dispatch_f_matcher ]]
        __rhx_dispatch_rs=$?
        (( __rhx_dispatch_rs == 0 )) && __rhx_dispatch_fit=1
        # the rule is named as the timeout notice names it: its path, else its command in backticks
        __rhx_dispatch_f_nm="${__rhx_dispatch_f_path}"
        [[ -n "$__rhx_dispatch_f_nm" ]] || __rhx_dispatch_f_nm="\`${__rhx_dispatch_f_command}\`"
        (( __rhx_dispatch_rs == 2 )) && __rhx_dispatch_err_matcher="${__rhx_dispatch_err_matcher}💥 MalfunctionError: hook rule matcher is no valid regex: \`${__rhx_dispatch_f_matcher}\` (${__rhx_dispatch_f_nm})"$'\n'"   └─ fix = run \`npx rhx init --hooks\` to rewrite the manifest from the roles"$'\n'
        ;;
    esac
    if [[ "$__rhx_dispatch_fit" != 1 ]]; then
      [[ -n "$__rhx_dispatch_trace" ]] && __rhx_dispatch_traced="${__rhx_dispatch_traced}hooks.dispatch[$$] ${__rhx_dispatch_event} · skip, matcher ${__rhx_dispatch_f_matcher} does not fit ${__rhx_dispatch_key:-(no key)} · ${__rhx_dispatch_f_path:-${__rhx_dispatch_f_command}}"$'\n'
      __rhx_dispatch_skips=$((__rhx_dispatch_skips + 1))
      continue
    fi

    __rhx_dispatch_timeout[__rhx_dispatch_n]="$__rhx_dispatch_f_timeout"
    __rhx_dispatch_kind[__rhx_dispatch_n]="$__rhx_dispatch_f_kind"
    __rhx_dispatch_path[__rhx_dispatch_n]="$__rhx_dispatch_f_path"
    __rhx_dispatch_frame[__rhx_dispatch_n]="$__rhx_dispatch_f_frame"
    __rhx_dispatch_args[__rhx_dispatch_n]="$__rhx_dispatch_f_args"
    __rhx_dispatch_command[__rhx_dispatch_n]="$__rhx_dispatch_f_command"
    __rhx_dispatch_rule_named
    __rhx_dispatch_n=$((__rhx_dispatch_n + 1))
  done < "$__rhx_dispatch_manifest"
}

# .what = whose rule this one is, where it was declared, and the address its invocation goes by
# .why  = the `#` line above a rule says what the rule's own fields can't: `# triggs · ` where its role declared it
#         under `triggs` (F236), and `shell://… · shell=<segment> · ` where it is a plain command (F304). a skill's
#         address is in the frame that rhx prints of it
#
# .note = a line with neither is from before the upgrade: a plain command there runs as on a box with no gate
__rhx_dispatch_rule_named() {
  __rhx_dispatch_f_form=onBrain
  __rhx_dispatch_f_address=''
  __rhx_dispatch_f_place=''
  __rhx_dispatch_f_role=''
  __rhx_dispatch_f_text="${__rhx_dispatch_f_label#\# }"
  if [[ "$__rhx_dispatch_f_text" == 'triggs · '* ]]; then
    __rhx_dispatch_f_form=triggs
    __rhx_dispatch_f_text="${__rhx_dispatch_f_text#triggs · }"
  fi
  [[ "$__rhx_dispatch_f_author" =~ ^repo=([^/[:space:]]+)/role=([^/[:space:]]+)$ ]] && __rhx_dispatch_f_role="${BASH_REMATCH[1]}/${BASH_REMATCH[2]}"

  # a plain command: its marker's place is ready-made on that line, since a path there may need an encoder
  if [[ "$__rhx_dispatch_f_text" == shell://*' · shell='* && "$__rhx_dispatch_f_text" =~ ^shell://repo=([^/]+)/role=([^/]+)/ ]]; then
    __rhx_dispatch_segment "${BASH_REMATCH[1]}" "${BASH_REMATCH[2]}"
    __rhx_dispatch_f_address="${__rhx_dispatch_f_text%% · shell=*}"
    __rhx_dispatch_f_text="${__rhx_dispatch_f_text#*" · shell="}"
    __rhx_dispatch_f_place="${__rhx_dispatch_sg}/shell=${__rhx_dispatch_f_text%% *}"
  fi

  # a skill
  if [[ "$__rhx_dispatch_f_frame" =~ \ repo=([^/]+)/role=([^/]+)/skill=([^/]+)$ ]]; then
    __rhx_dispatch_f_address="skill://repo=${BASH_REMATCH[1]}/role=${BASH_REMATCH[2]}/skill=${BASH_REMATCH[3]}"
    __rhx_dispatch_segment "${BASH_REMATCH[1]}" "${BASH_REMATCH[2]}" "${BASH_REMATCH[3]}"
    __rhx_dispatch_f_place="$__rhx_dispatch_sg"
  fi

  __rhx_dispatch_form[__rhx_dispatch_n]="$__rhx_dispatch_f_form"
  __rhx_dispatch_role[__rhx_dispatch_n]="$__rhx_dispatch_f_role"
  __rhx_dispatch_address[__rhx_dispatch_n]="$__rhx_dispatch_f_address"
  __rhx_dispatch_place[__rhx_dispatch_n]="$__rhx_dispatch_f_place"

  # its two lines, as an `rhx` inside it reads them: whose hook it is never rests on a file that may be gone (F267)
  __rhx_dispatch_lines[__rhx_dispatch_n]="${__rhx_dispatch_f_label}"$'\n'"${__rhx_dispatch_f_event}${__rhx_dispatch_us}${__rhx_dispatch_f_matcher}${__rhx_dispatch_us}${__rhx_dispatch_f_timeout}${__rhx_dispatch_us}${__rhx_dispatch_f_author}${__rhx_dispatch_us}${__rhx_dispatch_f_kind}${__rhx_dispatch_us}${__rhx_dispatch_f_path}${__rhx_dispatch_us}${__rhx_dispatch_f_frame}${__rhx_dispatch_us}${__rhx_dispatch_f_args}${__rhx_dispatch_us}${__rhx_dispatch_f_command}${__rhx_dispatch_us}${__rhx_dispatch_f_when}"
}

# .what = `repo=<$1>/role=<$2>`, and `/skill=<$3>` where one is given, as a marker's path has them, into __rhx_dispatch_sg
# .why  = `asPathSegmentOfUri` writes each: any byte but a letter, a digit, `.`, `_`, or `-` in percents, and a name
#         that is `all`, which stands for every one, with its first letter so
__rhx_dispatch_segment() {
  __rhx_dispatch_sg=''
  for __rhx_dispatch_sv in "repo=$1" "role=$2" ${3:+"skill=$3"}; do
    __rhx_dispatch_sk="${__rhx_dispatch_sv%%=*}"
    __rhx_dispatch_sv="${__rhx_dispatch_sv#*=}"
    case "$__rhx_dispatch_sv" in
      all) __rhx_dispatch_sv='%61ll' ;;
      .) __rhx_dispatch_sv='%2E' ;;
      ..) __rhx_dispatch_sv='%2E.' ;;
      *[!A-Za-z0-9._-]*)
        # byte by byte, and rare: a name of a role or a skill has these letters alone
        __rhx_dispatch_so=''
        __rhx_dispatch_sl="${LC_ALL-unset}"
        LC_ALL=C
        for (( __rhx_dispatch_si = 0; __rhx_dispatch_si < ${#__rhx_dispatch_sv}; __rhx_dispatch_si++ )); do
          __rhx_dispatch_sc="${__rhx_dispatch_sv:__rhx_dispatch_si:1}"
          case "$__rhx_dispatch_sc" in
            [A-Za-z0-9._-]) ;;
            *)
              printf -v __rhx_dispatch_sc '%d' "'$__rhx_dispatch_sc"
              printf -v __rhx_dispatch_sc '%%%02X' "$(( __rhx_dispatch_sc & 255 ))"
              ;;
          esac
          __rhx_dispatch_so="${__rhx_dispatch_so}${__rhx_dispatch_sc}"
        done
        [[ "$__rhx_dispatch_sl" == unset ]] && unset LC_ALL
        [[ "$__rhx_dispatch_sl" == unset ]] || LC_ALL="$__rhx_dispatch_sl"
        __rhx_dispatch_sv="$__rhx_dispatch_so"
        ;;
    esac
    __rhx_dispatch_sg="${__rhx_dispatch_sg:+${__rhx_dispatch_sg}/}${__rhx_dispatch_sk}=${__rhx_dispatch_sv}"
  done
}
