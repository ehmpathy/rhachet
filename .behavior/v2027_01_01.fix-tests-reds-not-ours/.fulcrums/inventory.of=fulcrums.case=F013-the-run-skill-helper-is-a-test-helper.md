---
disputes: arch-hazards-behavior/i003/nitpick.3
confidence: 85%
verdict: null
rework: clean
revoke: two-way
---
# F013: the optional `env` of `runSkill` in the skill suite

## .the fork

- **concede** — make `env` a required input, `null` for the default
- **dispute** — the helper is private to one test file

## .taken

dispute. `runSkill` is declared inside the test file and exported by none. the undefined-input rule guards the contracts that callers outside a file depend on, where a missed input is invisible. here the one reader sees every call.

## .the three tests

- reachable: no. no caller outside the file exists, so a forgotten input cannot pass a boundary
- rational: no. the file has a few call sites, read together
- relevant: yes, in the letter of the rule; no, in its reason

## .the rest

- baseless: no. i checked that the helper has no export
- reckless: no. if wrong, the cost is one required input; two-way
- orphaned: no. none, no work is left behind
