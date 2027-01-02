# S179 — one word for an invocation, a glyph for mechs, and no raw id

## .said

2026-12-30:

> why do i still see conflation of mech/run and mech/invoke ? shouldnt we conform to invoke and invocation throughout? no synonyms ? also, should we use ⚡ for the mech symbol, given hooks are already a different glyph and are a submech?

> yes, and forbid raw id. exid, slug, or uuid. never just id

## .settled

- `invocation` is the one word, in code, on the cli, on disk, and in prose; the noun `run` goes
- ⚡ is the glyph of mechs; 🪝 is for hooks alone
- an identifier is a slug, an exid, or a uuid, and never a bare `id`

## .landed

- F342, F343, F344
- `rule.forbid.raw-id.md`, `rule.prefer.emoji-language.md`, `term=mech.invocation`
