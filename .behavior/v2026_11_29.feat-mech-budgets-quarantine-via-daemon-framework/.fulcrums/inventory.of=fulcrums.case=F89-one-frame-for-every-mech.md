# F89 — one frame for every mech

- **fork**: how a role declares a trigger or a keep. (a) each kind its own shape: a `slug`, a `skill`,
  `args`, and a field per kind; (b) keyed by the skill's name, with no other name and no params; (c) the
  shape a role's hooks have today, for every kind
- **taken**: (c), ruled by the wisher (S109)

  | kind | `source`: what fires it | `filter` | `invoke` | `budget` | `slug` |
  |---|---|---|---|---|---|
  | hook | its event (`onTool`) | optional | ✓ | optional | optional |
  | cron | the clock, `{ every: 'PT1H' }` | — | ✓ | optional | optional |
  | sock | the place its events arrive | optional | ✓ | optional | optional |
  | keep | a call; it carries a `reason` | — | ✓ | optional | optional |

  a skill is what the others invoke, so it has no entry of this frame: only a budget
- **why not (b)**: one skill runs with different params from different triggers. `route.drive` runs at
  boot and at stop, with a different `--when`; a digest is ticked by a turn and by a clock
- **best-guessed within it**

  | point | guess | why |
  |---|---|---|
  | what `invoke` may name | ruled (S112): one `rhx` call, `'rhx git.repo.bundle'`, so it reads as a command and runs in a terminal. guessed: of a skill of the same role, never a wider shell line; one with no `rhx` is refused where authored | rhachet must know whose budget applies where the entry sets none |
  | the default `slug` | the invoked skill's name; a hook's is `<event>.<skill>` | most entries never clash. two of one kind that do are refused at `rhx init`, exit 2, both named, the fix a `slug` |
  | a cron's bare `every`, or a `source` | ruled (S111): `source: { every: 'PT1H' }`. the nest is a guess | `source` is what fires a trigg, whatever its kind. `every` inside it reads as a schedule, and leaves room for an `at` |
  | a hook's `source` | by place in the build (`onBrain.onStop`); written out in `mech.yml` (`source: onStop`) | published roles declare `hooks.onBrain` today |
  | a list, or keyed by slug, in `mech.yml` | ruled (S111): a list, as the build has. a mod names its entry by `slug` | a key would make the slug look required |
  | a key the entry's budget omits | the skill's own budget, then the defaults (F93) | a trigger names only what differs |
  | today's hooks, `{ command, timeout, filter }` | still accepted: `timeout` reads as `time.wall`; the slug is `<event>.<the file's name>`; `rhx init` names each one to move | 21 of the 27 live hook entries of this repo run no skill, so a refusal would break every published role the day this ships |

- **rework**: clean — a declaration shape; hooks alone exist today, and their old form still parses
- **confidence**: 95% for the frame; 75% for the table
- **where**: the yield, point 0 and the sample; `[i006]`, `g001`, `g006`, `g007`; the catalogs; every demo
  that declares a mech
- **supersedes**: F48 in part (a trigger's `skill` and `args` are one `invoke`)
- **verdict**: frame ruled 2026-12-28 (S109); the table best-guessed. amended since: a cron's source is
  `rhx get cron://PT1H --output echo` (F102), a hook's is its bare event name (F108), a keep's is `{ reason }` (F97),
  a `filter` is required or `null` (F98), and all four sit under one `triggs` (F103). there is no `slug` (F110): of two
  entries alike in `source` and `invoke`, `rhx init` skips the second, names it, and exits 0; a package's build fails
