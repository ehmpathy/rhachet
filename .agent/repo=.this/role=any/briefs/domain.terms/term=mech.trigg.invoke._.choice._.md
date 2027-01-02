# domain.term: invoke

term.chosen   = invoke
term.kind     = verb
term.boundary = mech.trigg
term.status   = DECLARED
term.synonyms.forbidden:
- command (any shell line; the field old hooks use)
- run
- exec
- skill + args (two fields for one call)

## .what

**the call a trigg makes, as a human types it: `rhx`, a skill of its role, and its params.**
`invoke: 'rhx digest.tick --kind turn'` runs as is in a terminal.

it is one `rhx` call of one skill, never a shell line: no pipe, no `&&`, no other program. so rhachet
always knows which skill's budget applies. with `--repo` or `--role` it may name a skill of another role. an invoke with no `rhx` in front is refused where authored.

with its `source`, the invoke tells one trigg from another: two triggs alike in both are refused where authored.

## .refs

- `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech/catalog.of=mech._.md`

## .reason

- `term=mech.trigg.invoke._.choice.reason.md`
