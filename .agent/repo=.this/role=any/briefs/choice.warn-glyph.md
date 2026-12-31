# choice.warn-glyph

> **scope — `repo=.this` (this rhachet repo only).** the etymology behind one glyph in this repo's
> emoji language (`rule.prefer.emoji-language`): why the **warn** glyph is `👉`, a hand that points.

## .what

the warn glyph is `👉`. it heads a caution callout and a degraded status leaf: a line that tells the
human to look at one fact, which neither halts the run nor names a fault.

```
😶🎙️ said to @:reviewer
   └─ 👉 screen probe unanswered (a loaded box) — verified by transcript; no action needed
```

it supersedes `🟡` for new output. an extant `🟡` stays until a change touches its line.

## .why a hand that points

- **a warn directs attention; it does not stop the reader.** the line says "look here": a weaker
  basis, a hold that an abort would drop, a cause worth a read. a pointer is the gesture for that. it
  carries the eye to the fact and lets the work go on
- **`🟡` read as a stop signal.** a colored circle reads as a traffic light, the family of `✋` and
  `💥`. a warn that looks like a halt makes the human stop and decode a line that asked for no halt.
  `✋` already owns the halt (caller-must-fix, exit 2), so a second stop-like glyph blurs the one that
  means it
- **it points at its own detail.** a warn leaf is a pointer to the clause that follows it. the hand
  faces right, toward the words, so the glyph and the line read as one gesture
- **it is width-safe.** `U+1F449` is `East_Asian_Width=W` per UAX #11, so it paints two cells on every
  terminal and no column to its right shifts (`rule.forbid.width-ambiguous-glyphs`, bhrain/telepath)

## .what it is not

| line | glyph | why not `👉` |
|---|---|---|
| a halt the caller must fix | `✋` | a halt, not a pointer |
| a fault the system must fix | `💥` | a fault, not a pointer |
| a tip that names the next command | `💡` | a tip is advice the human may take. a warn is a fact they should see |
| a one-line stderr fact about the run, no caution | `ℹ` | a notice informs. a warn points at a weaker basis or a risk |

## .see also

- `rule.prefer.emoji-language` — the inventory that lists `👉` as the warn glyph
- `choice.clone-glyph` — the peer etymology brief for `😶`
