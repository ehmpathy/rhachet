#!/usr/bin/env bash
######################################################################
# .what = poc: prove the claude setup-token flow end to end, and
#         never print a token
#
# .why  = the brains auth vision rests on a year-long setup token
#         (route v2026_11_14.feat-brains-auth-use-get-set, F31). this
#         skill measures what the mint leaves on disk, which reads
#         accept the token, and that a keyrack round trip keeps it
#         whole. the poc itself lives in the route, so a future
#         traveler finds it beside the decision it proves
#
# usage:
#   rhx brains.auth.spike.setup-token mint          # a human approves the browser page
#   rhx brains.auth.spike.setup-token mint.direct   # rhachet's own year-long mint, scope inference + profile
#   rhx brains.auth.spike.setup-token probe         # identity + usage reads with the token
#   rhx brains.auth.spike.setup-token fingerprint   # sha256 prefix of the captured token
#   rhx brains.auth.spike.setup-token code --from <file>   # hand a pasted browser code to a live mint
#   cat <token-source> | rhx brains.auth.spike.setup-token match   # compare by fingerprint
#   cat <token-source> | rhx brains.auth.spike.setup-token cli     # claude -p on that token, empty config dir
#
# guarantee:
#   - the token lives only at .temp/spike.setup-token/token (0600, gitignored)
#   - stdout and stderr mask every `sk-ant-*` shape
#   - exit 0 = done · 1 = malfunction · 2 = constraint (bad verb, no token captured)
######################################################################

set -euo pipefail

REPO_ROOT="$(git rev-parse --show-toplevel)"
POC="$REPO_ROOT/.behavior/v2026_11_14.feat-brains-auth-use-get-set/spike/setup-token/spike.setup-token.js"

# a value flag with no value is the caller's to fix, so it exits 2, never as bash's unbound var
require_value() {
  [[ $# -ge 2 && -n "$2" && "$2" != --* ]] && return 0
  echo "✋ ConstraintError: $1 names no value" >&2
  echo "   └─ rhx brains.auth.spike.setup-token code --from <file>" >&2
  exit 2
}

# parse args; the rhx runner forwards its own dispatch flags
VERB=""
FROM=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --skill|--repo|--role) shift 2 ;;
    --from) require_value "$@"; FROM="$2"; shift 2 ;;
    --help|-h) sed -n '2,24p' "$0"; exit 0 ;;
    mint|mint.direct|probe|probe.piped|fingerprint|match|code|cli|clone) VERB="$1"; shift ;;
    *) echo "✋ ConstraintError: unknown arg '$1'" >&2; echo "   └─ verbs: mint · probe · fingerprint · match · code --from <file>" >&2; exit 2 ;;
  esac
done
[[ -z "$VERB" ]] && { echo "✋ ConstraintError: a verb is required" >&2; echo "   └─ verbs: mint · probe · fingerprint · match · code --from <file>" >&2; exit 2; }

# hand a browser code to a live mint: the poc polls this file
if [[ "$VERB" == "code" ]]; then
  [[ -z "$FROM" || ! -f "$FROM" ]] && { echo "✋ ConstraintError: --from must name a file that holds the code" >&2; exit 2; }
  install -m 0600 "$FROM" "$REPO_ROOT/.temp/spike.setup-token/code.txt"
  echo "🔑 code handed to the live mint"
  exit 0
fi

exec node "$POC" "$VERB"
