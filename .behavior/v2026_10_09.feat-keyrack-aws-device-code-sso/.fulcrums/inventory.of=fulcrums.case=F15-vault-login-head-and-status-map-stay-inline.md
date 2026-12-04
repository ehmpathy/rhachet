# F15 — the vault's login head and status map stay inline in `triggerSsoLogin`

**the fork:** (a) extract the `which sso login?` head into an emitter and the status → outcome map
into a transformer (`asSsoLoginTriggerOutcome`) · (b) keep both inline in `triggerSsoLogin`.

**taken:** (b).

**why:**
- the head is a branch of the vault adapter's own unlock tree; its indent and the op's `indent:`
  option are set side by side in one body, so they cannot drift apart. split, they would
- the map is four rows with one caller. each row is pinned in `vaultAdapterAwsConfig.test.ts` via
  the mocked op (`approved`, `detached`, `failed`, `timedout`), so a transformer adds a file and no
  coverage (`rule.prefer.wet-over-dry`: one use)
- the op's own inline render (the expired-code line) was extracted to `emitAwsSsoLoginPriorExpired`
  — that render sits in a state-mutation loop, where a mixed grain costs a reader most

**rework:** clean — an extract-function of one body; no caller or contract changes.

**confidence 75%:** a second caller of the map would flip this to (a).

**where:** `src/domain.operations/keyrack/adapters/vaults/aws.config/vaultAdapterAwsConfig.ts`
(`triggerSsoLogin`).
