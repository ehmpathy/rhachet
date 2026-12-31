---
rework: clean
revoke: two-way
---

# F384: how the dispatcher talks to its gates, as built

- **the fork:** contract 20 says who does what at an event. it leaves open some of how, and two of its cases showed only once it ran.
- **taken:**

  | what | how |
  |---|---|
  | which gate a hook has | `mech.gate join`, for every kind of hook. a hook that is another program, or one that reads `$$`, keeps its pid through `exec`, so none needs `mech.gate start`; that stays for a keeper's hook alone (phase 7) |
  | a marker, before a rule with no gate | bash looks for its file by its exact path, with no process. only where one is there does it ask `mech admit` |
  | a refusal at `SessionStart` | exit 1, so it is shown and blocks no boot (F142) |
  | a call whose skill file is gone since the init | no `unwatched` record of its own, since the `rhx` it falls back to records itself |
  | a gate that is silent till the event's whole time is used | its rule is `lost`. contract 20 says so, yet the first draft ran that rule bare, after its time |
  | the end of the watchdog over the gates | by a word in its pipe, never by a signal: as it ends the first stuck gate the dispatcher wakes, and a signal then left the second one alive |
  | a plain hook that a budget refused, or that lost its gate | one line, by bash. the stop tells the rest (phase 9) |
  | the swap | `rhx hooks.dispatch.swap`, plan or apply. it fires seven events of this repo by both files, compares each exit, swaps by a rename, fires them again by claude's own path, and puts the old file back unless all agree |

- **a fault of today's dispatcher, cured on the way:** a signal that landed as its watchdog began to sleep left that `sleep` behind with claude's own pipe open, so claude waited for the rule's whole timeout, 31 s as seen. the sleep has no stream of claude's now.
- **`gate.stuck` and `gate.clocks`** (F379) are cases 1 and 7 of `hooks.dispatch.gates.integration.test.ts`, where the dispatcher is.
- **known, and let be:** a role or a skill whose name is past 200 bytes has its marker under a hashed name, which bash doesn't work out. its gate does, so only a box with no gate misses it.
- **what it costs:** a tool call here runs ten hooks. as claude would run them one by one, 1,760 ms of cpu; by this dispatcher, each under its gate, 810 ms. `rhx hooks.dispatch.cost`
- **confidence:** 94%. the table of verdicts is proven by 80 cases, bash 3.2 gives the same bytes, and this repo's own hooks run by it now
- **where:** `bin/hooks.dispatch.sh`, `bin/hooks.dispatch/`, `.agent/repo=.this/role=any/skills/hooks.dispatch.swap.sh`
- **verdict:** null
