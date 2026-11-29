#!/usr/bin/env bash
######################################################################
# .what = rhachet's write-time boot cap: refuse, at the write, a change to a `.this` role's boot
#         that would lift it past its budget.tokens, leave an orphan .md.min, or name a boot.yml
#         entry the boot drops
#
# .why  = the stop sweep (`roles cost --all --when hook.onStop`) learns of a breach a stop after
#         the write, in every seat; the writer is the one seat that can cure it in one edit, with
#         the file still open. the budget is the human's declaration, in a `.this` boot.yml
#
# usage (a PreToolUse hook on Edit|Write|MultiEdit, wired by `rhx init --hooks`):
#   bash ./node_modules/rhachet/bin/boot.cap.check.sh --when hook.onTool   # the tool call json on stdin
#
# guarantee:
#   - a call whose json names no `.agent/repo=.this/role=` path exits 0 here, in bash, with no fork
#   - exit 0 = allow · exit 2 = refused, with a ✋ ConstraintError on stderr that names the fix
#   - a measure that cannot run allows the write, with a 🟡 line on stderr
######################################################################
set -uo pipefail

__rhx_bootcap_here="${BASH_SOURCE[0]%/*}"
[[ "$__rhx_bootcap_here" == "${BASH_SOURCE[0]}" ]] && __rhx_bootcap_here="."

# a hook run with no .this path in its payload moves no boot: pass with no fork
if [[ "${1:-}" == "--when" && "${2:-}" == "hook.onTool" ]]; then
  __rhx_bootcap_payload=''
  IFS= read -r -d '' __rhx_bootcap_payload || true
  [[ "$__rhx_bootcap_payload" == *'.agent/repo=.this/role='* ]] || exit 0
  exec node "$__rhx_bootcap_here/../dist/contract/cli/invokeBootCapCheck.js" "$@" <<< "$__rhx_bootcap_payload"
fi

# any other invocation reaches the node entry, which names the expected form
exec node "$__rhx_bootcap_here/../dist/contract/cli/invokeBootCapCheck.js" "$@"
