# F10 — the code term is `cursor`, not `watermark`

- **fork.** the mark of how far a consumer has absorbed the intake
  - (a) `cursor` — the wish's own title ("intake cursors") and nheuron's contract (`.intake/cursor.<c>`)
  - (b) `watermark` — the wisher's word in S4
- **taken.** (a). the wish names it, and nheuron's lifted contract keys files on it. `watermark` also names a distinct concept in stream systems (the event-time bound past which a window closes), so it may read as that
- **rework.** clean: a rename of the cursor files and two op names, before any release
- **confidence.** 70%. the wisher used `watermark` once, as an aside, which may be a preference
- **where.** `src/domain.operations/clone/exchange/intake/*Cursor.ts`; `.intake/cursor.<consumer>`
- **verdict.** open
