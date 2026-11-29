#!/usr/bin/env bash
######################################################################
# .what = rhachet's write-time boot budget: refuse, at the write, a change to a `.this` role's boot
#         that would lift it past its budget.tokens, leave an orphan .md.min, or name a boot.yml
#         entry the boot drops
#
# .why  = the stop sweep (`roles cost --all --when hook.onStop`) learns of a breach a stop after
#         the write, in every seat; the writer is the one seat that can cure it in one edit, with
#         the file still open. the budget is the human's declaration, in a `.this` boot.yml
#
# usage (a PreToolUse hook on Edit|Write|MultiEdit, wired by `rhx init --hooks`):
#   bash ./node_modules/rhachet/bin/boot.budget.check.sh --when hook.onTool   # the tool call json on stdin
#
# guarantee:
#   - a call whose json names no `.agent/repo=.this/role=` path exits 0 here, in bash, with no fork
#   - exit 0 = allow · exit 2 = refused, with a ✋ ConstraintError on stderr that names the fix
#   - a measure that cannot run (no node, no built entry, no tokenizer) allows the write, with a
#     🟡 line on stderr; a defect of the check fails closed, a 💥 MalfunctionError on exit 2
######################################################################
set -uo pipefail

__rhx_bootbudget_here="${BASH_SOURCE[0]%/*}"
[[ "$__rhx_bootbudget_here" == "${BASH_SOURCE[0]}" ]] && __rhx_bootbudget_here="."

# a hook run with no .this path in its payload moves no boot: pass with no fork
if [[ "${1:-}" == "--when" && "${2:-}" == "hook.onTool" ]]; then
  __rhx_bootbudget_payload=''
  IFS= read -r -d '' __rhx_bootbudget_payload || true
  [[ "$__rhx_bootbudget_payload" == *'.agent/repo=.this/role='* ]] || exit 0

  # no node, or an entry never built: the measure cannot run here, so the write passes, named
  __rhx_bootbudget_entry="$__rhx_bootbudget_here/../dist/contract/cli/invokeBootBudgetCheck.js"
  if ! command -v node > /dev/null || [[ ! -f "$__rhx_bootbudget_entry" ]]; then
    echo "🟡 boot budget at write: the measure could not run (no node on PATH, or no $__rhx_bootbudget_entry); this write is allowed unchecked, and the stop sweep still measures the boot" >&2
    exit 0
  fi
  exec node "$__rhx_bootbudget_entry" "$@" <<< "$__rhx_bootbudget_payload"
fi

# any other invocation reaches the node entry, which names the expected form
exec node "$__rhx_bootbudget_here/../dist/contract/cli/invokeBootBudgetCheck.js" "$@"
