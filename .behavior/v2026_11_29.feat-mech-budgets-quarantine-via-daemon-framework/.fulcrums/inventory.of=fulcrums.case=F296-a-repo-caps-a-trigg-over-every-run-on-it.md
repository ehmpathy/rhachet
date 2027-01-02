# F296 — a repo caps a trigg over every run on it

- **amended by F322**: a disk key in such a cap lowers what a skill's own budget says, and fences no one

- **fork**: a repo wants no hook on `hook://brain.onTalk` to take longer than 1 s, whichever role or skill it is. today it would mod each entry of each role
- **taken**: the shape, ruled by the wisher. the repo's own file may name a trigg, and no mech

  ```yaml
  # .agent/budget.mech.yml
  triggs:
    hook:
      - source: hook://brain.onTalk
        budget:
          time:
            wall: 'PT1S'
          reason: a person waits on it
  ```

- **best-guessed within it**

  | point | guess | why |
  |---|---|---|
  | `source` | the trigg's address, and never a command with flags: `cron://PT1H`, `sock://github.events` | it is about the trigg, and no one entry (`[i002]`) |
  | a filter, a call, a wildcard | none | no one asked for one; each would be a second way to pick an entry |
  | which keys | those an entry may set, so no `proc.width`. bare, or under `per.maximum` (F295); `sum` and `per.default` are ignored, and named | it is a maximum, and naught else |
  | how it combines | one more maximum: the lowest of the role's, the repo's, and this one binds | one rule for every maximum (`[i003]`) |
  | a breach | that skill on that trigg is struck, as at any other key | `[i008]` as it is |
  | when it binds | the next run, with no init | as each limit of that file |

- **a skill on a capped trigg is under a budget**, so what it leaves alive there is ended too. the same skill, called by hand, isn't (`[i003]`)
- **the gate does no sum**: the compile writes a line per skill, per role, and one for all, with that trigg in it, ahead of the same line with none. the first match wins, as before
- **a hook that is a plain command** is reached too, by each key (F304)
- **a keeper** is bound there by `time.*` alone, since its box is one for every trigg (F305)
- **the rung**: reuse, of the maximum and of the flat file's own lines
- **amends**: F20, F93, F96
- **rework**: clean · **revoke**: two-way
- **confidence**: 90%
- **where**: vision, point 1; blueprint, contracts 1, 3, 5, 6, 7, and 17; `[i003]`, `[g001]`; usecase 2; matrix 3
- **verdict**: the shape ruled 2026-12-30; the table best-guessed
