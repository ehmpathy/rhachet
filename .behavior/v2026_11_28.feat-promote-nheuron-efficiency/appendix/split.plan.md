# split of pr 875 (seed S4)

source of all work: branch `beav/feat-promote-nheuron-efficiency-on-847` (pr 875, left intact).
each layer is a branch from the one below; each pr closes its own task only (F39).

| layer | branch | task | contents |
|---|---|---|---|
| L1 | beav/feat-mech-yml-contract-on-858 | #858 | mech.yml parser + MechFile/MechLine, record compile beside the manifest, init --hooks lines, mods with inits/** + mech.yml, bin/rhx PATH, sample assets |
| L2 | beav/perf-dispatch-skips-what-cannot-act-on-853 | #853 | dispatcher: PostToolUse keyed on tool_name, record read, fits skip, in-process deny with the stock tail (F40) |
| L3 | beav/fix-dispatch-messages-on-880 | #880 | malformed rule skipped alone, bad fits regex named, stale record named once per seat, ` (deny)` suffix |
| L4 | beav/fix-after-hooks-true-event-on-862 | #862 | after moment (`when: after`), adapter hookMoments, the event tables, sync moves a dispatcher to its true event |
| L5 | beav/feat-permission-request-on-861 | #861 | onPermission event, PermissionRequest fail-to-human in the dispatcher |
| L6 | beav/feat-run-ledger-on-859 | #859 | ledger write + measure subshell (priced rules only), roles mech ledger/cost/measure/lines |
| L7 | beav/feat-hook-quarantine-on-860 | #860 | quarantine bench in dispatcher, markers, roles mech quarantine get/del, the stop sweep |
| L8 | beav/feat-unit-quarantine-on-864 | #864 | roles mech units, systemd drop-ins, poll, strike |
| L9 | beav/feat-boot-budget-on-863 | #863 | boot.budget.check.sh, write-time refusal |
| park | beav/park-intake-for-879 | — | intake files only, no pr (F41) |

## the measure (2026-11-29)

`rhx hooks.dispatch.cost --before .log/settings.main-dispatch.json --after .log/settings.branch-dispatch.json --event PreToolUse --tool Bash --command pwd --runs 9`, this repo's actor manifest, no record:

| dispatcher | processes forked | execs | cpu per call |
|---|---|---|---|
| main | 139 | 61 | 890 ms |
| pr 875 | 150 | 61 | 880 ms |

+11 forks per call, one per rule the event met; cpu within noise. so the measure subshell is no
efficiency: it rides L6 (#859), wrapped round priced rules only, so a seat with no record pays no fork.

## no split pair

each effect task (#858–#864) asks for effects alone; #853 was already split from them. no task asks
for both kinds, so no pair is pushed.
