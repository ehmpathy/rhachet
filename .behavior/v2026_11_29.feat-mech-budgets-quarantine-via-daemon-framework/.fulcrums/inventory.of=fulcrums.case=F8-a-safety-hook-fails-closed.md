# F8 — a safety hook fails closed

- **fork**: the extant #888 never quarantines a `safety: true` hook ("a safety hook kept live"); the nheuron vision watches it but never signals it. options: (a) exempt safety hooks; (b) cancel them at the breach like any hook, and treat a cancelled or quarantined safety hook as a deny
- **taken**: (b). an exempt hook is an unwatched mech, the exact gap the wish closes. a guard killed mid-verdict must not fall through to allow; a deny is the safe default (`rule.require.safe-by-default`), and the deny text names the quarantine and `quarantine del`, so the human sees why each call is refused
- **rework**: clean — one branch in the dispatcher merge
- **confidence**: 70% — a quarantined safety hook on `PreToolUse *` would deny every tool call until its quarantine is del'd; that is loud and safe, but heavy
- **where**: `case=5`
- **verdict**: open
- **stands**, plus (S151): `rhx roles mech quarantine get` and `del` always pass a quarantined guard, so a clone can lift
  what stops it
