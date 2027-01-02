# g001 — `mech.yml` keys and units are stable

## .promise

a role's `mech.yml` (generated for a published role, written by hand for a role of `repo=.this`), a repo's mod of it, and
the repo's own opt-in `.agent/budget.mech.yml` read the same way in every minor release:

- **the headers**: `budget.sum`, `budget.per.default`, `budget.per.maximum`; `skills:`; `triggs:`, with `hook`, `cron`, and
  `sock` under it, each a list of triggs. a budget key with no header in front is `budget.per.maximum`'s (F295)
- **a skill**: its `budget`, and, for a keeper, its `keeper` with one key, `reason`
- **a trigg**: the five keys of `[i015]`. `filter.what` is a regex over what the event names, as `catalog.of=mech.kind=hook`
  lists. a sock's is matched whole; a hook's as claude reads its own matchers: a list, `Write|Edit`, whole, and any other regex anywhere (F436). `when: before` on `hook://brain.onTool` makes the hook a guard
- **any budget**: a `reason`, why a key of it sits above the default
- **the budget keys**, each with its unit (`[i004]`):

  | key | unit |
  |---|---|
  | `time.wall` · `time.cpu` | `IsoDuration`, a total over an invocation |
  | `iron.cpu.rate` | `CORE` |
  | `iron.ram.size` · `iron.disk.size` | a size; a disk size limits the bytes in a mech's dir, across every live invocation that shares it |
  | `iron.disk.rate` | a size per time, writes only. either disk key, in a skill's or a trigg's own budget, keeps that skill's writes in its own dir; a maximum lowers it and gives none; a `per.default` may not have one, nor may a keeper (F335); under a `sum`, each is the total of the skills that have one (F321, F322) |
  | `proc.width` · `proc.depth` | `TASK`: root tasks at once, per skill and trigg, and under a `sum` over them all · tasks under one root |

- **a value's words** (`'CORE 2'`, `'MiB 256'`, `'PT90S'`) parse the same, also once rhachet swaps its local `IsoQuant` for
  the `iso-quant` package
- **which file lists what**: a role's file lists every trigg its build declares, and each skill with a budget or a `keeper`.
  a mod is sparse: it finds a trigg by its `source` and `invoke`, and changes its `budget` alone, with no `filter` to write; of the role it may set the `budget`, key by key; of a skill it may set the `budget`, and say
  `keeper: { reason }`, never take one away (F208). the repo's own file names no mech; under
  `triggs:` it names a trigg by its address, to limit it with a `budget` or take it away with `forbid: { reason }` (F296, F297)
- **how layers combine**: `[i003]`, `[i005]`
- **a hook in its older form**, `{ command, timeout, filter? }`, still parses: `timeout` ends it, as it does today, and
  no `filter` reads as `null`

a new budget key may arrive in a minor. a rate always slows an invocation, never strikes it. a key never changes its unit family
or sense, and is never removed, outside a major.

## .exclusions

- the order and layout of a generated file; its content is promised
- the text of a skip or a notice that `rhx init` prints
- a default: rhachet ships none, and never writes `.agent/budget.mech.yml`

## .proof

an acceptance test per key: a `mech.yml` that sets it, an invocation past it, the verdict
