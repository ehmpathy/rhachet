# S147 — the misfits among the kinds are settled

## .said

2026-12-29, on the misfits of F113, each quoted with the question it answers:

on `rhx get` for every kind of address:

> yeah i like it;

> except shell is turtle theme, not rhachet theme right?

on where a skill's budget sits in the build:

> yeah obvi use mech.yml's shape;

on `--mechs`, which takes triggs only:

> hmm. in the future, --mechs could take skills too. if we wanted to say init with only briefs for example

on the four fields of a run's record:

> obvi use the skill and trigg and clone option ;

on `--reason` in place of `--why`:

> reason it is;

on `--since` as an IsoDuration, and `--by skill|trigg|clone|role`:

> yeah since $IsoDuration

> i think yes

on `allow.scheduler`:

> what is that; … needs both what and reason

> yeah just delete it;

on the fix for `rhx init`'s exit 1:

> just bundle it;

## .settled

- `rhx get <address>` answers for every kind; rhachet's lookups carry `🔭`, since the shell is the mechanic's
- the build takes `mech.yml`'s shape: `skills: { <name>: { budget } }`
- `--mechs` keeps its name, so it may later leave out skills too
- a run's record says `skill`, `trigg`, `clone`
- `--reason`, one word everywhere
- `--since <IsoDuration>`; `statistics --by skill|trigg|clone|role`
- `allow.scheduler` is gone; the refusal of a scheduler inside a run stays
- the fix for `rhx init` over an absent role package ships in this pr

## .landed

| where | what |
|---|---|
| `appendix/settled.docs-pass.md` | each line, as the docs pass reads it |
| F113 | the grid, ruled |
| F26 | reversed |
| F111 | `--reason` |
| every doc of the design | the docs pass |
