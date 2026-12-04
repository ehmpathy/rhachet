# F30 — the tip line's raw dim codes on a pipe wait for a pr of their own

**the fork:** (a) gate the tip's `\x1b[2m` on a tty in this pr · (b) catch it as a dream.

**taken:** (b) — `.dream/v2026_12_04.fix.keyrack-tip-line-dim-codes-on-a-pipe.md`.

**why:** the render is shared by every keyrack vault and predates this behavior (#525); the fix
resnaps eleven blackbox snapshots across suites the sso work does not own. safe, but dirty: it
would widen the pr to every keyrack surface. the bytes are cosmetic to a robot that reads words;
no approval or secret rides on them.

**rework:** clean — a flag into one emitter, and a resnap.

**confidence 80%:** a reviewer may hold it a blemish this pr's snapshots carry and should fix.

**where:** `src/domain.operations/keyrack/cli/emitKeyrackKeyBranch.ts:97,105,123`.
