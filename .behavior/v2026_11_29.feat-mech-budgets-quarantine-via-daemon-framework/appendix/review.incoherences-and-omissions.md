# review: incoherences and omissions

three reviewers read the whole vision on 2026-12-29: runs and budgets, triggs and enrollment, omissions. `read` marks an
entry whose source was re-read by the driver; `reported` marks one that was not. no doc is changed yet.

## .the wisher decides

| # | gap | where | recommended |
|---|---|---|---|
| D1 | is a keep a label on its skill, under the skill's one budget? | F112 | yes. it also settles A11 and A12 |
| D2 | a quarantined guard on every tool call denies every tool call, the `quarantine del` that would lift it included, so the seat is stuck until a human steps in. read | yield `.what is awkward`, q13, case 5 | the dispatcher always lets `rhx roles mech quarantine get` and `del` through |
| D3 | a box with no delegated cgroup (ci, a container, an ssh login) refuses every skill run, and yet still gets the hooks installed. so there each hook run is refused, and each guard denies. read | yield `.how it works`, `.edgecases`; a002; case 12 | run unwatched, record it as such, and name the fix. it reverses "no unwatched run by accident" |
| D4 | on upgrade day no published role has a budget, so each skill gets `PT15S` of wall and of cpu. a long one (`git.release --watch`, `git.repo.test`) is cancelled each time and quarantined at its third. read | yield `.rollout` names three daemons only | the repo's default is loose on `time.*` and firm on `iron.*` and `proc.*`, which are what starve a box; its values come from a ledger of the published skills, taken before release |

decided 2026-12-29: **D2** yes; **D3** yes, run it and warn (S151); **D4** no defaults: no limit
without an explicit budget, in the role's `mech.yml` or the repo's opt-in `.agent/budget.mech.yml` (S152). it also
settles A12: a role with no budget is never struck. open: D1.

## .fixes that need no decision

| # | gap | fix | source |
|---|---|---|---|
| A1 | a published hook runs a bare command (`bash …/inits/x.sh`, `node -e …`, `rhachet roles boot`), not an `rhx` skill call, so a strike on it has no `skill://` address | an old-form hook is cancelled at its `timeout`, as today, and is never quarantined until its role moves it to an `rhx` call; init names it | read |
| A2 | no doc says which hook is a guard, yet a quarantined guard must deny | a guard is `hook://brain.onTool` with `when: before`: the one hook that can deny. no new key | read |
| A3 | `proc.width` is counted per skill in some docs and per entry in others | it is the skill's, over every trigg and caller, and no entry may set it. an entry's `budget` narrows its own run only | read |
| A4 | the refusal offers "grant it budget here"; the case index and the wish say a raise is no cure | the refusal leads with `rhx roles mech cost`; the mod comes last, and only with a measured figure in its `reason` | read |
| A5 | `breach: { runs, window }` is a key no shape has | drop the claim: three strikes, one rhachet window, no key | read |
| A6 | an hourly cron cannot reach three strikes in one hour, though a sample shows it quarantined for just that | the window is the longer of one hour and three ticks of the cron | reported |
| A7 | the refusal in cases 3, 4, 8, 9, and 12 prints a `del` with no `--trigg`, which lifts the skill on every trigg | each printed `del` names the `--trigg`, and the `--clone` where one is set | read |
| A8 | the ledger names skill and trigg, never the entry, so two entries on one stream with a budget each cannot be set beside their own cost | the record gains `invoke` | read |
| A9 | the exit code of a refused or cancelled hook is unsaid; exit 2 would make a full lint hook deny the edit | a guard denies; any other hook is skipped, with a line on stderr | read |
| A10 | one skill calls another through `rhx`: who ends it, who is struck | the callee runs in a node of its own below the caller's, so a cancel of the caller ends both; a refused callee is no strike on its caller | reported |
| A11 | two keeps of one skill share one `keep://` address | gone with D1: one skill, one slice, whatever its params | read |
| A12 | the keyrack daemon starts inside a run today, so on day one each role that reads a key is struck for an orphan | rhachet starts it in a slice of its own, outside the run; ships in this pr | reported |
| A13 | an event that always fails: one strike in two docs, three in the general law | one: a retry's cancel is `struck: 0`, and the event's last try strikes | read |
| A14 | cron ticks count from each week's start in three places, and from one fixed Monday in a fourth, so `PT5H` differs | one fixed Monday, everywhere | read |
| A15 | a demo keeps 600 events in one minute, past the cap of 120 | the demo sends 100 | read |
| A16 | a sock's retry waits for the next event, which may never come | the next `rhx init` or boot drains it too | read |
| A17 | what an entry added or removed does with events that wait | a new entry sees new events only; a removed one's owed runs drop, recorded | reported |
| A18 | which os unit serves two roles, or two clones, on one cron | one unit per worktree and address, gone once no carrier is left | reported |
| A19 | a wide quarantine has no file form; `clone=all` over a clone's own copy is unsaid; a clone that exits "takes its quarantines with it", though only a `del` lifts one | the marker's path writes `all` for what is left out; `clone=all` covers every copy; a clone's exit runs a recorded `del` | reported |
| A20 | a trigg's uri in a marker's path has `:` and `//` | percent-encoded | read |
| A21 | names for a run that never started: `refused`, `skipped`, `quarantined`, `skipped true` | `refused` where a gate turns it away; `skipped` for a cron tick while the last run lives; `quarantined` for the marker write alone | reported |
| A22 | what a hook's `filter` matches off `onTool`, and what `null` means there | one table, one line per event; `null` is every one | read |
| A23 | a mod cannot pass its role's own maximum, so for a skill at that maximum the local path is dead | the refusal then names the upstream path alone | reported |
| A24 | no page for "rhachet itself is at fault": a false strike, a corrupt marker, a full event ledger | one howto brief | read |
| A25 | the role author's page (declare, price, test, debug) is owed after execution | write it before the blueprint | reported |
| A26 | the wish names #882 to #888 and #891 to #894; the yield answers for five of them | one line per pr, and the pr's title | read |

## .no gap found

- every point of the wish, and every ruled seed, is kept, or is overridden by a later seed
- each requirement from 28 to 42 has its place in the vision
