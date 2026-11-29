# domain.term: quarantine

term.chosen   = quarantine
term.kind     = noun (and verb: to quarantine a line)
term.boundary = hook
term.synonyms.forbidden:
- disable (a human act on a hook; a quarantine is the bench's, lifted by its key)
- block (a hook's verdict on a call, never a status of the hook)
- ban
- mute

## .what

the status of a priced line the bench took out of service after it tripped its price: a marker at
`<quarantine dir>/tools/<key>.json`, with the strikes as its receipt. the dispatcher skips a quarantined hook
(cut `quarantined`); a unit's timer or service is masked. a safety line is never quarantined, only named.
`roles mech quarantine del --mech <key>` lifts it, `--trial N` on probation.

## .refs

- src/domain.operations/mech/genMechQuarantineMarker.ts
- src/domain.operations/mech/delMechQuarantineMarker.ts
- src/contract/cli/invokeRolesMech.ts   (`roles mech quarantine get | del`)

## .reason
- `term=quarantine._.choice.reason.md`
