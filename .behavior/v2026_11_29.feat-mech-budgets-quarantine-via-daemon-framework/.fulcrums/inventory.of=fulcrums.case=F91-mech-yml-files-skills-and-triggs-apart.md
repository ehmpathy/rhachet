# F91 — `mech.yml` files skills and triggs apart

- **fork**: how a role's `mech.yml` lays out its mechs. (a) five peer sections, `skill: hook: cron: sock:
  keep:`; (b) two headers, `skills:` and `triggs:`, with the four trigg kinds under the second
- **taken**: (b), ruled by the wisher (S110). a skill has only a budget; a trigg has the whole frame of F89

  ```yaml
  skills:
    git.repo.test:
      budget: …
  triggs:
    hook: …
    cron: …
    sock: …
    keep: …
  ```

- **best-guessed within it**

  | point | guess | why |
  |---|---|---|
  | the four kinds under `triggs:` | singular, as before (S68), each a list of entries (S111) | the word is the kind of what each entry declares |
  | the role's build | unchanged: `skills`, `hooks.onBrain`, `crons`, `socks`, `keeps`, with no `triggs` level | published roles declare `hooks.onBrain` today |
  | the cli | nested the same way (S155): `rhx roles triggs get` for all, `rhx roles triggs crons get` for one kind; `--mechs hooks,crons,socks` stays | one shape in the file and on the cli |

- **rework**: clean — a layout; no `mech.yml` ships yet
- **confidence**: 95% for the headers; 75% for the table
- **where**: the yield, points 0 and 1; `g001`; `catalog.of=mech._.md`; each demo that shows a `mech.yml`
- **verdict**: ruled 2026-12-28 (S110); the table best-guessed
- **superseded in part** (F112): `triggs:` has three kinds; a keeper sits under `skills:`
