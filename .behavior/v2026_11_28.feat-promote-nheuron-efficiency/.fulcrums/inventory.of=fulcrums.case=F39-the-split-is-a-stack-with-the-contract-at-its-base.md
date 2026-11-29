# F39 — the split is a stack, with the mech.yml contract at its base

## .the fork

pr 875 splits into an efficiency pr (#853) and an effect pr per task. the prs can each branch from
main, or stack.

- **taken**: one stack, each pr based on the one below it: #858 (the `mech.yml` contract, the record
  compile, `bin/rhx` PATH, the mods, the `init --hooks` lines) at the base, then #853 (efficiency),
  then #880 (the three dispatcher messages), then #862, #861, #859, #860, #864, #863, as their code
  depends
- **other**: each pr from main, with the shared files (`bin/hooks.dispatch.sh`, `invokeRolesMech.ts`,
  the two acceptance suites) cut per pr and merged by whoever lands second

## .why taken

#853 says it itself: `fits:` and `deny:` are `mech.yml` keys, so they reach the dispatcher only
through the #858 parser and its record. the ledger, the quarantine and the units each read the
record and the ledger key. so no effect pr past #858 builds from main alone, and the efficiency pr
cannot either. a stack keeps each diff to its own task and each base green.

## .rework

clean: a pr low in the stack that lands rebases the rest; a reorder of two prs that share no file is
a rebase.

## .confidence

85%. the commander may prefer the `tool_name` matcher alone first from main (#853 §6 allows it);
that is one more small pr below #858, and a clean change.

## .where

the split of pr 875, after seed S4.
