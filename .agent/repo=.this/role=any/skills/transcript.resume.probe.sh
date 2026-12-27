#!/usr/bin/env bash
######################################################################
# 🧮 transcript.resume.probe — does a compressed transcript still resume?
#
# .what = in a proof dir it makes for itself, open one throwaway -p
#         session, compress its transcript to .jsonl.zst, and try
#         --resume and --continue with only the .zst present. then
#         inflate it, check it is byte-identical, and --resume again
#
# .why  = issue #937: the decision to keep old transcripts compressed
#         rests on two facts a read cannot prove. claude does not open
#         a .zst, and an inflate before the spawn restores the resume.
#         the brain's reply is the record: it must name a marker only
#         the first turn held
#
# usage:
#   run `rhx transcript.resume.probe help` — `show_help()` below is the one source
#
# guarantee:
#   - every file it writes or removes sits inside its proof dir,
#     .temp/transcript.resume.probe/<run>/; a path outside it is refused
#   - it never reads or writes a transcript of any worktree: the session
#     it acts on is one it opened, under its own CLAUDE_CONFIG_DIR
#   - its claude takes the user config source only, so no repo hook
#     (a route's Stop hook) acts on the trial turn
#   - login: CLAUDE_SECURESTORAGE_CONFIG_DIR='', as every clone spawns
#     (asBrainCliSpawnEnv), so claude reads the box's own login
#   - exit 0 = measured, 1 = the measure failed, 2 = bad input
#
# .note = the domain-root 🧮 roots every line, as in boot.resume.probe
######################################################################
set -euo pipefail

# the caller's args, less the --skill/--repo/--role pair rhx injects
ORIGINAL_ARGS=()
SKIP_NEXT=""
for ARG in "$@"; do
  if [[ -n "$SKIP_NEXT" ]]; then SKIP_NEXT=""; continue; fi
  case "$ARG" in
    --skill|--repo|--role) SKIP_NEXT="yes" ;;
    *) ORIGINAL_ARGS+=("$ARG") ;;
  esac
done

# ONE help text, reached from both call sites (a direct call, and an `rhx` call)
show_help() {
  echo "🧮 transcript.resume.probe — does a compressed transcript still resume?"
  echo "   ├─ usage"
  echo "   │  └─ rhx transcript.resume.probe [--model <model>] [--claude <bin>]"
  echo "   ├─ options"
  echo "   │  ├─ --model    the brain model; haiku when absent"
  echo "   │  └─ --claude   the claude binary; the one on PATH when absent"
  echo "   ├─ exits"
  echo "   │  ├─ 0 = measured; the verdict is ✓ or ✗, and a ✗ exits 0 too, so gate on the verdict line"
  echo "   │  ├─ 1 = the measure failed or was inconclusive"
  echo "   │  └─ 2 = bad input, or no login reached the proof dir"
  echo "   ├─ writes"
  echo "   │  ├─ .temp/transcript.resume.probe/<run>/, and naught else"
  echo "   │  └─ the dir stays after every run; remove it: rhx rmsafe --path <dir> --recursive"
  echo "   ├─ the bound check"
  echo "   │  └─ scans this repo's actor dirs for a trial session; a home dir sits outside the repo"
  echo "   ├─ login"
  echo "   │  └─ the one a clone reaches: CLAUDE_SECURESTORAGE_CONFIG_DIR='', or an env credential"
  echo "   └─ spends real tokens — four short -p turns at the repo root; each prompt forbids tools"
  exit 0
}

# emit one qualified error tree on stderr, then exit with the code its class carries
# named args: kind=<constraint|malfunction> what=<text> [hint=<text>] [detail=<text>]
fail() {
  local kind="" what="" hint="" detail="" arg
  for arg in "$@"; do
    case "$arg" in
      kind=*) kind="${arg#kind=}" ;;
      what=*) what="${arg#what=}" ;;
      hint=*) hint="${arg#hint=}" ;;
      detail=*) detail="${arg#detail=}" ;;
    esac
  done
  local header="💥 MalfunctionError: $what"
  local code=1
  if [[ "$kind" == "constraint" ]]; then
    header="✋ ConstraintError: $what"
    code=2
  fi
  # a blank line parts the turn lines above from this tree, once a turn has run
  [[ -n "${PROOF:-}" && -e "$PROOF/t1.open.log" ]] && echo "" >&2
  echo "🧮 transcript.resume.probe" >&2
  echo "   ├─ ran = rhx transcript.resume.probe${ORIGINAL_ARGS[*]:+ ${ORIGINAL_ARGS[*]}}" >&2
  echo "   ├─ $header" >&2
  if [[ -n "${PROOF_REL:-}" ]]; then
    echo "   ├─ proof dir = $PROOF_REL" >&2
    echo "   │  └─ to remove it, when read: rhx rmsafe --path $PROOF_REL --recursive" >&2
  fi
  if [[ -n "$detail" ]]; then
    echo "   ├─ detail" >&2
    printf '%s\n' "$detail" | tail -n 20 | while IFS= read -r ROW; do
      echo "   │  │ $ROW" >&2
    done
  fi
  echo "   └─ hint = ${hint:-rhx transcript.resume.probe help}" >&2
  [[ "$code" -eq 2 ]] && exit 2
  exit 1
}

# belay when a flag's value is absent or is itself a flag
# named args: flag=<name> value=<candidate>
require_val() {
  local flag="" value="" arg
  for arg in "$@"; do
    case "$arg" in
      flag=*) flag="${arg#flag=}" ;;
      value=*) value="${arg#value=}" ;;
    esac
  done
  if [[ -z "$value" || "$value" == --* ]]; then
    fail kind=constraint what="absent value for $flag"
  fi
}

if [[ "${1:-}" == "help" || "${1:-}" == "--help" || "${1:-}" == "-h" ]]; then
  show_help
fi

MODEL="haiku"
CLAUDE_BIN=""

while [[ $# -gt 0 ]]; do
  case $1 in
    --model)
      require_val flag=--model value="${2:-}"
      MODEL="$2"
      shift 2
      ;;
    --claude)
      require_val flag=--claude value="${2:-}"
      CLAUDE_BIN="$2"
      shift 2
      ;;
    --skill|--repo|--role)
      require_val flag="$1" value="${2:-}"
      shift 2
      ;;
    --)
      shift
      ;;
    help|--help|-h)
      show_help
      ;;
    *)
      fail kind=constraint what="unknown argument $1"
      ;;
  esac
done

# the tools it needs. `type -P` searches PATH only: a box may wrap claude in a shell function
# (to route it through rhx enroll), and `command -v` would name that function, not a binary
if [[ -z "$CLAUDE_BIN" ]]; then
  CLAUDE_BIN="$(type -P claude || true)"
fi
if [[ -z "$CLAUDE_BIN" || ! -x "$CLAUDE_BIN" ]]; then
  fail kind=constraint what="no claude binary at '${CLAUDE_BIN:-PATH}'" hint="pass one: rhx transcript.resume.probe --claude <bin>"
fi
for TOOL in zstd jq cmp timeout realpath; do
  command -v "$TOOL" >/dev/null || fail kind=constraint what="$TOOL is not on PATH" hint="install $TOOL, then re-run"
done
# the proof-dir guard needs `realpath -m` (gnu coreutils); a bsd realpath lacks it
realpath -m -- / >/dev/null 2>&1 || fail kind=constraint what="this realpath has no -m, which the proof-dir guard needs" hint="install gnu coreutils (on macos: brew install coreutils), then re-run"

# the proof dir: every write lands under it
REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || true)"
if [[ -z "$REPO_ROOT" ]]; then
  fail kind=constraint what="the cwd is not inside a git repo, so no proof dir can be placed" hint="run from a repo root: cd <repo> && rhx transcript.resume.probe"
fi
RUN="$(date -u +%Y%m%dT%H%M%SZ).$$"
PROOF_REL=".temp/transcript.resume.probe/$RUN"
PROOF="$REPO_ROOT/$PROOF_REL"
CFG="$PROOF/config"
mkdir -p "$CFG"
MARKER="BARNACLE-$$"

# fd 3 = the probe's own stdout. each turn runs inside $(…), whose stdout is the result json, so a
# turn says its progress to fd 3. stdout, not stderr: rhx streams a skill's stdout and shows its
# stderr only when the exit is nonzero, so a progress line on stderr never reaches a good run
exec 3>&1

# .what = refuse a path that does not sit inside the proof dir
# named args: path=<path>
inside_proof() {
  local path="" arg
  for arg in "$@"; do
    case "$arg" in
      path=*) path="${arg#path=}" ;;
    esac
  done
  # expand `..` and links first, so a path that only looks inside cannot pass
  path="$(realpath -m -- "$path")"
  case "$path" in
    "$(realpath -m -- "$PROOF")"/*) ;;
    *) fail kind=malfunction what="refused a write outside the proof dir: $path" ;;
  esac
}

# .what = one -p turn under the proof dir's config; prints its result json, or empty
# named args: log=<file> prompt=<text> [resume=<id>] [continue=yes]
turn() {
  local log="" prompt="" resume="" cont="" arg
  for arg in "$@"; do
    case "$arg" in
      log=*) log="${arg#log=}" ;;
      prompt=*) prompt="${arg#prompt=}" ;;
      resume=*) resume="${arg#resume=}" ;;
      continue=*) cont="${arg#continue=}" ;;
    esac
  done
  local args=(-p "$prompt" --model "$MODEL" --output-format json --setting-sources user)
  [[ -n "$resume" ]] && args+=(--resume "$resume")
  [[ "$cont" == "yes" ]] && args+=(--continue)

  # say which turn runs, on fd 3: four claude spawns take several seconds, and a silent wait
  # reads as a hang. the step comes from the log name, since each turn runs in a subshell
  local name step
  name="$(basename -- "$log" .log)"
  case "$name" in
    t1.*) step=1 ;;
    t2a.*) step=2 ;;
    t2b.*) step=3 ;;
    *) step=4 ;;
  esac
  echo "🧮 turn $step of 4 · $name" >&3

  local status=0
  # a hung claude must not hang the probe: 300s per turn, far past a one-line haiku reply
  CLAUDE_CONFIG_DIR="$CFG" CLAUDE_SECURESTORAGE_CONFIG_DIR="" timeout 300 "$CLAUDE_BIN" "${args[@]}" >"$log" 2>"$log.stderr" </dev/null || status=$?
  echo "$status" >"$log.exit"
  jq -c -R 'fromjson? | select(type == "object" and .type == "result")' "$log" | tail -n 1
}

# .what = the reply text of a turn, or its stderr's last line when it gave no result, cut to 80
#   columns for display
# .why = a cut reply ends in `…`, so a quote never reads as the whole reply: the measure reads
#   the full `.result`, and a marker past column 80 must not look absent from the quote
# named args: log=<file> result=<json>
says() {
  local log="" result="" arg text
  for arg in "$@"; do
    case "$arg" in
      log=*) log="${arg#log=}" ;;
      result=*) result="${arg#result=}" ;;
    esac
  done
  if [[ -n "$result" ]]; then
    text=$(printf '%s' "$result" | jq -r '.result // empty' | tr -d '\n')
  else
    text=$(tail -n 1 "$log.stderr" | tr -d '\n')
  fi
  if (( ${#text} > 80 )); then
    printf '%s…' "${text:0:79}"
    return
  fi
  printf '%s' "$text"
}

# step 1: a throwaway session that holds the marker
T1=$(turn log="$PROOF/t1.open.log" prompt="Do not use any tools. The marker word is $MARKER. Reply with exactly: OK")
SESSION=$(printf '%s' "$T1" | jq -r '.session_id // empty')
if [[ -z "$SESSION" ]]; then
  # claude's own login refusals, read from the 2.1.358 strings and matched whole, so an unrelated
  # word (a "catalog in …") never reads as one. every expiry form ends in "Please run /login"
  if grep -qiE 'not logged in|please run /login|claude auth login|invalid api key' "$PROOF/t1.open.log.stderr" "$PROOF/t1.open.log"; then
    fail kind=constraint what="no claude login reached the proof dir, so no trial session could open" \
      detail="$(tail -n 5 "$PROOF/t1.open.log.stderr")" \
      hint="the probe reaches the login a clone reaches (CLAUDE_SECURESTORAGE_CONFIG_DIR=''). log in on this box (claude /login), or set ANTHROPIC_API_KEY for the run, then re-run: rhx transcript.resume.probe"
  fi
  fail kind=malfunction what="turn 1 named no session_id" detail="$(tail -n 5 "$PROOF/t1.open.log"; tail -n 5 "$PROOF/t1.open.log.stderr")" hint="the full output is at $PROOF_REL"
fi
FILE="$(find "$CFG" -path '*/projects/*' -name "$SESSION.jsonl" -print -quit)"
if [[ -z "$FILE" ]]; then
  fail kind=malfunction what="no transcript for session $SESSION under the proof dir"
fi
inside_proof path="$FILE"
cp "$FILE" "$PROOF/pristine.jsonl"
RAW_BYTES=$(wc -c <"$FILE")
VERSION=$(jq -r -R 'fromjson? | .version // empty' "$FILE" | tail -n 1)

# step 2: compress, drop the raw file, so only the .zst is left. each path is guarded before
# the write or the rm that touches it
inside_proof path="$FILE.zst"
zstd -3 -q "$FILE" -o "$FILE.zst"
inside_proof path="$FILE"
rm "$FILE"
ZST_BYTES=$(wc -c <"$FILE.zst")
ASK="Do not use any tools. What is the marker word? Reply with only the word, or NONE."
T2A=$(turn log="$PROOF/t2a.resume.zst.log" prompt="$ASK" resume="$SESSION")
T2A_EXIT=$(cat "$PROOF/t2a.resume.zst.log.exit")
T2A_SAYS=$(says log="$PROOF/t2a.resume.zst.log" result="$T2A")
T2B=$(turn log="$PROOF/t2b.continue.zst.log" prompt="$ASK" continue=yes)
T2B_EXIT=$(cat "$PROOF/t2b.continue.zst.log.exit")
T2B_SAYS=$(says log="$PROOF/t2b.continue.zst.log" result="$T2B")

# a --continue or --resume that opened a fresh session leaves its own transcript; it stays, in the proof dir
# step 3: inflate, check the bytes, then --resume
inside_proof path="$FILE"
zstd -d -q -f "$FILE.zst" -o "$FILE"
ROUNDTRIP="differs"
cmp -s "$FILE" "$PROOF/pristine.jsonl" && ROUNDTRIP="byte-identical"
T3=$(turn log="$PROOF/t3.resume.raw.log" prompt="$ASK" resume="$SESSION")
T3_EXIT=$(cat "$PROOF/t3.resume.raw.log.exit")
T3_SAYS=$(says log="$PROOF/t3.resume.raw.log" result="$T3")

# .what = yes when a turn's whole reply names the marker
# .why = `says` is cut to 80 columns for display; the measure reads the full `.result`, so a
#        marker past column 80 still counts
# named args: result=<json>
recalls() {
  local result="" reply arg
  for arg in "$@"; do
    case "$arg" in
      result=*) result="${arg#result=}" ;;
    esac
  done
  reply="$(printf '%s' "$result" | jq -r '.result // empty' 2>/dev/null)"
  [[ "$reply" == *"$MARKER"* ]] && echo yes || echo no
}
T2A_RECALLS=$(recalls result="$T2A")
T2B_RECALLS=$(recalls result="$T2B")
T3_RECALLS=$(recalls result="$T3")

# the bound, checked: no trial session may land in a real actor dir. each id the probe's turns
# named is looked for under every actor's projects dir in this repo; a hit means a turn escaped
# the proof dir's CLAUDE_CONFIG_DIR
T2B_SESSION=$(printf '%s' "$T2B" | jq -r '.session_id // empty')
ESCAPED=0
for ID in "$SESSION" ${T2B_SESSION:+"$T2B_SESSION"}; do
  HITS=$(find "$REPO_ROOT/.agent/.actors" -path '*/projects/*' -name "$ID.jsonl*" 2>/dev/null | wc -l)
  ESCAPED=$((ESCAPED + HITS))
done

# each turn must have answered, or been refused for the cause under test; any other fault (a
# lapsed login, a 529, a timeout) recalls no marker too, so it would read as proof or as a false
# premise. such a run is inconclusive, never a verdict
T2A_REFUSED="no"
[[ "$T2A_EXIT" != "0" && "$T2A_SAYS" == *"No conversation found"* ]] && T2A_REFUSED="yes"
FAULTED=""
[[ "$T2A_REFUSED" == "no" && ( "$T2A_EXIT" != "0" || -z "$T2A" ) ]] && FAULTED="the .zst-only --resume (t2a)"
[[ -z "$FAULTED" && ( "$T2B_EXIT" != "0" || -z "$T2B" ) ]] && FAULTED="the .zst-only --continue (t2b)"
[[ -z "$FAULTED" && ( "$T3_EXIT" != "0" || -z "$T3" ) ]] && FAULTED="the --resume after the inflate (t3)"

# a second witness, beside the reply text: the session id each turn answered for. t3 must answer
# for the trial session; a --continue that answered for it yet recalled no marker means the brain
# lapsed, not that the loader missed it. when the two witnesses disagree, no verdict is drawn
T3_SESSION=$(printf '%s' "$T3" | jq -r '.session_id // empty')
[[ -z "$FAULTED" && "$T3_SESSION" != "$SESSION" ]] && FAULTED="the --resume after the inflate (t3) answered for session '${T3_SESSION:-none}', not the trial's"
[[ -z "$FAULTED" && "$T2B_SESSION" == "$SESSION" && "$T2B_RECALLS" == "no" ]] && FAULTED="the .zst-only --continue (t2b) reached the trial session yet named no marker"

# an escape breaks the wish's bound, so it is reported first, even over a fault
if [[ "$ESCAPED" != "0" ]]; then
  fail kind=malfunction what="$ESCAPED trial session file(s) landed in an actor dir, outside the proof dir" \
    hint="find them: rhx globsafe --pattern '.agent/.actors/**/projects/**/$SESSION.jsonl*'"
fi
if [[ -n "$FAULTED" ]]; then
  [[ "$FAULTED" == *")" ]] && FAULTED="$FAULTED faulted"
  fail kind=malfunction what="$FAULTED, so the measure is inconclusive" \
    detail="t2a exit $T2A_EXIT · '$T2A_SAYS'
t2b exit $T2B_EXIT · '$T2B_SAYS'
t3 exit $T3_EXIT · '$T3_SAYS'" \
    hint="read the turn logs at $PROOF_REL, then re-run"
fi

echo ""
echo "🧮 transcript.resume.probe --model $MODEL"
echo "   ├─ proof dir = $PROOF_REL"
echo "   ├─ claude = ${VERSION:-unknown} · $CLAUDE_BIN"
echo "   ├─ trial session = $SESSION"
echo "   │  ├─ marker = $MARKER"
echo "   │  └─ raw = $RAW_BYTES bytes · zst = $ZST_BYTES bytes"
echo "   ├─ with only the .zst present"
echo "   │  ├─ --resume   · exit $T2A_EXIT · recalls the marker = $T2A_RECALLS · says '$T2A_SAYS'"
echo "   │  └─ --continue · exit $T2B_EXIT · recalls the marker = $T2B_RECALLS · says '$T2B_SAYS'"
echo "   ├─ after an inflate"
echo "   │  ├─ roundtrip = $ROUNDTRIP"
echo "   │  └─ --resume   · recalls the marker = $T3_RECALLS · says '$T3_SAYS'"
echo "   ├─ the bound"
echo "   │  ├─ trial sessions found in this repo's actor dirs = $ESCAPED"
echo "   │  └─ to remove this proof, when read: rhx rmsafe --path $PROOF_REL --recursive"
if [[ "$T2A_RECALLS" == "no" && "$T2A_REFUSED" == "yes" && "$T2B_RECALLS" == "no" && "$ROUNDTRIP" == "byte-identical" && "$T3_RECALLS" == "yes" ]]; then
  echo "   └─ ✓ claude reads no .zst; an inflate before the spawn restores the resume"
  exit 0
fi
echo "   └─ ✗ the premise is false as stated; read the logs in the proof dir"
# a ✗ is a measure, not a fault: exit 0, as `exits` in help says. a caller gates on the verdict line
exit 0
