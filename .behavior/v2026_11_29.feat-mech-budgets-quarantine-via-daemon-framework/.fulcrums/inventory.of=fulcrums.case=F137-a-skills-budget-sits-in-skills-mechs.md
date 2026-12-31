# F137 — in a role's build, a skill's budget sits in `skills.mechs`

- **superseded by F336**: a build has one key, `mech`, with `skills` in it
- **fork**: the design says a build lists skills with budgets under `skills`, but `Role.skills` already has `solid`,
  `rigid`, `dirs`, and `refs`. where does the list go? (a) `skills.mechs`; (b) a peer key, `mechs`; (c) skill names beside
  the four
- **taken**: (a):

  ```ts
  skills: {
    dirs: {
      uri: __dirname + '/skills',
    },
    refs: [],
    mechs: {
      'use.testdb': {
        keeper: {
          reason: 'tests in later turns share one postgres',
        },
        budget: {
          time: {
            wall: 'PT2M',
          },
        },
      },
    },
  },
  ```

- **why not (c)**: a skill named `dirs` would collide, and `Role.typed` reads the four for its types
- **what stays**: `mech.yml` says `skills:` with the names right under it, as the vision shows
- **rework**: clean — one key of the build, before any role uses it
- **confidence**: 70%: the word `mechs` also covers triggs, which sit in `triggs`
- **where**: `Role.ts:84`; `g001`; the vision's point 0
- **verdict**: best-guessed 2026-12-29
