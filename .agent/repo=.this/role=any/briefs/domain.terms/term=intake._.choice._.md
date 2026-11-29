# domain.term: intake

term.chosen   = intake
term.kind     = noun
term.boundary = clone
term.synonyms.forbidden:
- inbox (a consumer of the intake, never the intake itself)
- transcript (the source the intake reads, never its record)
- prompts
- messages (a `clone get` turn, in or out; the intake keeps only the human's)

## .what

a clone's record of what the human typed: one entry per human turn, kept once at Stop, read by each consumer from
its own cursor. `<actor>/.intake/<UTC day>.jsonl`, entries `{ id, at, text, transcript, byte, origin? }`.

## .refs

- src/domain.operations/intake/genIntakeCapture.ts       (the one read at Stop)
- src/domain.operations/intake/getAllIntakeEntries.ts    (`IntakeEntry`)
- src/contract/cli/invokeIntake.ts                       (`rhachet intake capture | read | ack | get`)
- .agent/repo=.this/role=user/briefs/roles/howto.wire-the-intake.md

## .reason
- `term=intake._.choice.reason.md`
