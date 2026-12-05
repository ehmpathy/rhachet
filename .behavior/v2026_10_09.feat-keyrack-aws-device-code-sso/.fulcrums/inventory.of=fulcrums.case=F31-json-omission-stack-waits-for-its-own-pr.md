# F31 — the `--json` omission's stack waits for a pr of its own

**the fork:** (a) drop `stack` from the json omission cause in this pr · (b) catch it as a dream.

**taken:** (b) — `.dream/v2026_12_04.fix.keyrack-unlock-json-omission-cause-carries-a-stack.md`.

**why:** the serializer is shared by every keyrack vault's `--json` and predates this behavior. a
field dropped from a machine-read contract wants its own review. the payload a robot needs —
`message`, `code.slug` `KEYRACK_UNLOCK_AWAITS_APPROVAL`, `code.exit` 2, and the `hint` with the
exact re-run — is present and proven (case27). the stack names only this box's own source tree.

**rework:** clean — one serializer, one unit case.

**confidence 75%:** a reviewer may weigh the absolute paths a leak worth a fix now.

**where:** `src/contract/cli/invokeKeyrack.ts:2135` — `JSON.stringify({ unlocked, omitted })`, where each errored omission holds its whole error, stack and all.
