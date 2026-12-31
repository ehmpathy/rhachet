---
rework: clean
revoke: two-way
---
# F339 — the watch says what it costs, beside what it stopped

- **fork 1**: how is it known that the watch burns less than it recovers?
  - (a) a target, asserted once (F125)
  - (b) that, a test that replays two runaways with the watch and without, and the same balance on record for the very box it is on
- **taken**: (b), ruled in kind by the wisher (S175)
- **measured**, by `rhx mech.gate.net.probe --runs 1000`, by the kernel's own count per cgroup; linux 6.8, 36 cores, load 10:

  | what | figure |
  |---|---|
  | one sound run, every cap set | 2.6 ms of cpu more, and some 0.4 ms of the kernel's own |
  | 100 gates that wait, for 10 s | no cpu; 315 KiB of ram each |
  | one strike's settler | 150 ms of cpu, 40 MiB |
  | a loop left alive by each call, 20 s | 7.62 s of cpu with no watch, and 40 tasks left; 0.65 s with it, and none |
  | a call that never ends, 20 s | 50.01 s of cpu with no watch, and 4 tasks left; 3.46 s with it, and none |
  | this worktree's own load, 12,270 hook runs a day | 36.85 s of cpu a day, 0.0012 % of the box. one leaked loop burns that in 16.8 min |

- **fork 2**: what does the report say was saved?
  - (a) "cpu saved", by some guess at how long each would have gone on
  - (b) what each had in use as it was ended, which is measured, and how soon that would have burned the watch's own cost again, which says "had it gone on"
- **taken**: (b). no one can measure what never ran
- **what is on record**: `overhead` and `freed` in each record, and an event `upkeep` for work that is no one run's. the gate reads its own cpu and ram with one call, `getrusage`, as it ends
- **the rung**: add. it is asked for, and nowhere else can the cost be seen
- **what it costs**: two fields and one event in the ledger; two tests
- **not cheaper**: ram, as a strike lands: 40 MiB for some 0.15 s. and a role over its shared sum has a settler per ended run, with no third strike to stop it
- **amends**: F125, F135
- **confidence**: 93%. the gate that was measured is a probe's, with the caps and the ledger line of the real one, and not its marker checks nor its flat file; ci's `gate.cost` asserts the real one
- **where**: blueprint, contracts 9 and 17, "what the watch costs, and what it saves", `gate.cost`, `gate.net`; `[g005]`, `[i013]`; the vision's `statistics` sample; the criteria's "the watch's own cost"
- **verdict**: ruled in kind 2026-12-30; the shape best-guessed
