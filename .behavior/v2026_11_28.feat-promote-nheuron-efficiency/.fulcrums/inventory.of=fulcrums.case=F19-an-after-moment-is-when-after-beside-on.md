# F19 — an after moment is `when: after` beside `on:`, never a seventh event word

## .the fork
F16 has a line name rhachet's brain events, and rhachet has five (`onBoot`, `onTool`, `onPermission`,
`onTalk`, `onStop`). claude's PostToolUse and StopFailure have no event word of their own. so a line
must say the after moment some other way:
- (a) a `when: after` key beside `on: onTool Write`
- (b) a suffix on the event word: `on: onTool.after Write`
- (c) new event words: `onToolAfter`, `onStopAfter`

## .taken
(a). it is the same word the rhachet hook contract already uses (`BrainHookFilter.when`), so a line and a
role's `hooks.onBrain` say the moment the same way. (b) puts a second concept into one word; (c) adds
event words that `BrainHookEvent` does not have. the parser refuses `when: after` on an event with no
after moment, and refuses `on: PostToolUse` with the fix `on: onTool …, with when: after`.

## .rework
clean: one key in the parser, one refusal text. no file in the wild uses it yet (the 51 nheuron lines
move once under F16 anyway).

## .confidence
80%: it reuses an extant contract word. the open part is whether the commander prefers the suffix
form for brevity.

## .where
`src/domain.operations/mech/asMechFileOfYamlText.ts`, `src/domain.objects/MechLine.ts`

## .verdict
open
