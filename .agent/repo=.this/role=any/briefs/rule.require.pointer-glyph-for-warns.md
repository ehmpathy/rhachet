# rule.require.pointer-glyph-for-warns

> **a warn opens on `👉`, and so does a degraded leaf. `🟡` appears in no new output.**

a **warn** is a line the reader must act on, though naught halted: a set-aside, a stale state, a
hazard ahead. a **degraded leaf** is a step that succeeded on a weaker basis than the full one. both
point the eye at one fact and let the run go on, so both wear `👉`. a halt is `✋` or `💥`; a tip is
`💡`.

```
👍  👉 boot set aside 1 role content defect — the clone still boots; each line names how to solve it
👍  👉 probe-blind (older clone) — verified by transcript
👎  🟡 boot set aside 1 role content defect — …
👎  ⚠️ boot set aside 1 role content defect — …
```

## .why

- a pointer directs the eye and lets the run go on; a colored circle reads as a traffic light, the
  family of the halt glyphs, and makes the reader stop for a line that asked for no stop
  (`choice.warn-glyph`)
- `U+1F449` is `East_Asian_Width=W`, so it holds its two cells on every terminal

## .the test

> **must the reader look, though naught halted?**

yes → `👉` · it halted → `✋` / `💥` · a next move → `💡`

## .extant output — fix forward, no sweep

an extant `🟡` or `⚠️` stays until a change touches its line; repair it on the way through. a bulk
rewrite is forbidden: every touched line moves a snapshot.

## .enforcement

- a new or edited warn or degraded leaf that opens on aught but `👉` = **blocker**
- `🟡` in new output = **blocker**
- an extant glyph in a line no change touched = not a violation

## .see also

- `choice.warn-glyph` — why `👉`, and why not `🟡`
- `rule.prefer.emoji-language` — the inventory that registers `👉`
- `rule.forbid.colons-in-stdout` — the line shape a warn takes
