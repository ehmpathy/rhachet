# rule.require.keyrack-emoji-palette

## .what

keyrack cli output has a **signature domain glyph** — the lock `🔐` — that roots **all** of
its output, both **success / operation** (`keyrack set`, `keyrack firewall`, `keyrack` list,
the set summary) AND **blocked / error** (`getKeyrackBlockedReport`,
`getKeyrackInfraInitErrorReport`). `🔐` is keyrack **domain vocabulary**: it is deliberately
**not** the generic treestruct shell-root `🐚` and **not** any rhachet role mascot (the
mechanic seaturtle `🐢`, the driver owl `🦉`, the dreamer moon `🌙`, etc.).

when you read a keyrack snapshot — success OR blocked — and see `🔐` where the generic
treestruct spec would show `🐚` (or where the shared failure grammar would show a `🐢`
mascot header), that is **correct and intended** — not a blemish. keyrack owns its root glyph
across every output mode.

**both output modes root on `🔐`, by design:**

| mode | root | example |
|------|------|---------|
| **success / operation** | `🔐 {command}` (keyrack signature — no vibe header) | `🔐 keyrack set …`, `🔐 keyrack list`, `🔐 keyrack firewall`, `🔐 keyrack infra init` |
| **blocked / error** | `🔐 {command}` + `└─ ✋ ConstraintError: …` / `└─ 💥 MalfunctionError: …` (keyrack signature — no seaturtle header) | `getKeyrackBlockedReport`, `getKeyrackInfraInitErrorReport` |

**every** keyrack output roots directly on `🔐 {command}` — no `🐢 cowabunga!`/`🐢 righteous!`
success vibe header, and no `🐢 bummer dude…` blocked vibe header. a keyrack line that opens
with any `🐢` mascot header **diverges** from this convention and is a defect. keyrack is a
credential **domain**, not a rhachet **role**, so no role mascot belongs in its output — the
fresh-vs-found / blocked signal belongs in the leaf phrases (`✨ created` / `👌 already found`
/ the blocked node), not a mascot at the root.

the blocked path keeps the shared **`{glyph} {ClassName}: {message}`** node and the **`hint`**
leaves that name the fix (the repo-wide ergonomist recovery grammar,
`rule.require.errors-name-the-fix`) — only the **root** is keyrack's own `🔐`, in place of the
shared `🐢 bummer dude…`/`🐚` header. so `🐢` never appears in keyrack output at all.

⚠️ **the node names the ERROR CLASS, never the term `blocked`.** the glyph and the class are a
PAIR — `✋ ConstraintError` (the caller fixes it, exit 2) and `💥 MalfunctionError` (the server
fixes it, exit 1) — and both are read off the error's own constructor, so they cannot drift.
a node that reads `✋ blocked:` has dropped the one token that names the owner
(`rule.require.unabridged-error-prefix`).

## .why

- **keyrack is a credential domain.** a lock `🔐` reads instantly as "secrets / vault /
  credential setup." that recognizability is worth more, in this one domain, than
  conformance to the generic shell-root glyph or the shared mascot failure header.
- **domain glyphs are a feature, not drift.** the same way each rhachet role has a mascot
  that flavors its voice, keyrack — a domain, not a role — flavors its cli with a lock.
  the glyph tells the human *which tool speaks* before they read a word.
- **no mascot leak, success or blocked.** a role mascot (the mechanic `🐢`) at the root of a
  credential-domain tool blurs which thing speaks. keyrack's root is its own lock, uniformly,
  so a human never mistakes a keyrack failure for a mechanic-role message.
- **the confusion this rule prevents.** the generic treestruct rubric
  (`ergonomist/briefs/cli/rule.require.treestruct-output.md`) reserves `🐢` for the vibe
  header and `🐚` for the shell root. a reviewer who applies that rubric to a keyrack
  snapshot mis-reads keyrack's `🔐` root as "wrong emoji for the shell-root slot." it is
  not wrong — keyrack is exempt from the generic root glyph **by this rule**. keyrack's
  `🔐` is its shell root, in both success and blocked output.

## .the palette

| glyph | slot | denotes |
|-------|------|---------|
| `🔐` | **root** (keyrack's own, in place of `🐚` / a `🐢` mascot header) | a keyrack credential operation OR a keyrack failure (`keyrack set`, `keyrack firewall`, a blocked report, …) |
| `✋` | blocked leaf **and** status leaf | (a) the blocked node under the `🔐` root on a CALLER-fixable failure (`✋ ConstraintError: {message}`) — the shared `ConstraintError` glyph, exit 2; (b) a per-key **errored** row in a batch unlock whose cause the caller must fix (`errored ✋`) — an sso login that awaits approval, a grant to fix. one glyph, one sense: *the caller acts next* |
| `🔑` | status leaf | a granted key / access confirmed |
| `🔗` | value leaf | an auth url the human must visit |
| `🚫` | status leaf | access blocked |
| `💥` | blocked leaf **and** status leaf | (a) the blocked node under the `🔐` root on a SERVER-fixable failure (`💥 MalfunctionError: {message}`) — the shared `MalfunctionError` glyph, exit 1; (b) a per-key **malfunction** in a batch unlock (`errored 💥`) — a live fault (throttle, network, decrypt-denied, no-identity) that was isolated so the batch continued. one glyph, one sense: *the server broke*. distinct from `🚫` access-blocked and `🫧` absent |
| `🫧` | status leaf | credential absent / not yet filled — the rack does not hold it at the shape asked for (omission reason `absent`) |
| `👻` | status leaf | credential **lost** — the rack holds a record, but the vault no longer serves the value (omission reason `lost`). distinct from `🫧`: the record is present, the value is gone, so the remedy is to re-cut rather than to first register |
| `🌐` | status leaf | credential **remote** — a write-only vault, whose `get` is null by construction (omission reason `remote`). not a fault at all: the value lives somewhere this host cannot read, so no local remedy applies |
| `👌` | confirm leaf | input received / choice accepted |
| `⏳` | status leaf | a wait that ends on its own, its most seconds named: the rest of the interval aws set before the next ask, or a peer's claim on the login slot. no remedy is asked; the run goes on |
| `✓` / `✗` | status leaf | step succeeded / failed (shared with the generic spec) |
| `├─` `└─` `│` | branches | tree structure (shared with the generic spec) |

### the omission-status subset — one glyph per `reason`, no spares

four of the status leaves above (`🫧` absent, `👻` lost, `🌐` remote, `💥` errored) are not
loose decoration: they are a **closed set**, one per value of
`KeyrackKeyOmission['reason']`, rendered through the single
`KEYRACK_OMISSION_STATUS_LABEL` map. the `reason` union is itself a published contract — it
is the exit-code input (`asKeyrackUnlockExitCode`) and the render discriminant
(`emitKeyrackKeyBranch`) — so the glyph set moves only when that union moves.

the four are deliberately distinguishable **because the remedy inverts between them**: a
`🫧 absent` key must be registered, a `👻 lost` key must be re-cut, a `🌐 remote` key needs no
local action at all, and a `💥 errored` key names a live fault to diagnose
(`rule.require.errors-name-the-fix`). one glyph for all four would name the wrong move for
three of them.

🟡 the `errored` reason alone splits by **who fixes it**, since its exit code already does
(`asKeyrackUnlockExitCode`: all-constraint → exit 2, else 1). one classifier,
`asKeyrackErroredFault`, feeds both the exit code and the row: a `ConstraintError` cause renders
`errored ✋`, any other `errored 💥` — so a row never wears 💥 while the process exits 2 for
the same cause.

⚠️ to add a fifth `reason` is therefore a **two-part** contract change: the union AND this
table. a fifth reason that renders with a reused glyph is a defect.

## .the boundary — keyrack glyphs vs rhachet glyphs

| you might confuse… | but it is… |
|--------------------|------------|
| `🔐` (keyrack root, success OR blocked) | keyrack's **domain** glyph — NOT the treestruct `🐚`, NOT a mascot |
| `🐢 cowabunga!` (a role's success header) | a **rhachet** role vibe — never a keyrack root (keyrack uses `🔐`) |
| `🐢 bummer dude…` (a role's failure header) | a **rhachet** role vibe — never a keyrack root (keyrack uses `🔐`) |
| `🦉` `🌙` etc. (role mascots) | **rhachet role** flavor — never in keyrack output |

the disjointness that matters: keyrack's root is `🔐` and only `🔐` — never a role mascot,
never `🐢 cowabunga!`, never `🐢 bummer dude…`, in success or in a blocked report. do not read
the `🔐` root as a treestruct violation; do read any `🐢` header in keyrack output as a defect.

## .where

- all keyrack cli output: `src/domain.operations/keyrack/**`
- success roots: `vaultAdapterOsSecure.ts`, `vaultAdapter1Password.ts`,
  `vaultAdapterGithubSecrets.ts`, `setupAwsSsoWithGuide.ts`, `getKeyrackFirewallOutput.ts`,
  `asKeyrackListTreestruct.ts`
- blocked roots: `getKeyrackBlockedReport.ts`, `getKeyrackInfraInitErrorReport.ts`

## .enforcement

`🔐` as the keyrack root — success AND blocked — is the **established, repo-wide keyrack
convention**. therefore:

- a flag on keyrack's `🔐` root (success or blocked) as a treestruct blemish = **not a defect**
  (mis-applied generic rubric; keyrack owns its root by this rule).
- a `🐢` mascot header (`🐢 cowabunga!` on success, `🐢 bummer dude…` on a blocked report) in
  keyrack output = **a defect** — keyrack roots on `🔐`, no role mascot.
- conversion of a single keyrack vault's `🔐` root to `🐢`/`🐚` = **a defect** — it diverges
  that one vault from the others and breaks the keyrack-wide convention. such a change is a
  keyrack-wide UX decision (wisher scope), not a per-behavior edit.

## .see also

- `ergonomist/briefs/cli/rule.require.treestruct-output.md` — the generic treestruct spec
  this rule carves keyrack's root glyph out of.
