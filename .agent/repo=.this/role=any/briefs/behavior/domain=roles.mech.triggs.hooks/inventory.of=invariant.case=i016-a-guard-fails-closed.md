# i016 — a guard fails closed

## .statement

a guard is a hook on `hook://brain.onTool` with `when: before`: the one hook that can deny a call. a guard that is
cancelled, quarantined, or gives no verdict denies the call. its exit is its verdict, as claude reads it: 0 allows, unless its
output asks or denies, by an `rhx` call as by a plain command (F222); 2 denies; any other end is none. an exit 2 whose stderr has a line that opens with `💥 MalfunctionError`, or bash's own
`<file>: line <n>: `, is a crash and no verdict (F207); so is an installed guard for which `rhx` finds no skill as it runs, or two (F231). a guard whose role can't be read stays as it last was, and denies
as before (F230). every other hook in that spot is skipped, with a line on
stderr. where the denial is rhachet's (a guard cancelled, quarantined, or with no verdict), **a cure of that guard passes**, so a clone can lift
or mend what stops it, with no human (F198), and the denial names what passes (F213):

| why the guard denied | what passes |
|---|---|
| it overran, crashed, had no room, was `lost`, its skill isn't there or is found twice, or it is quarantined by strikes | `rhx roles mech quarantine get`, `quarantine del`, `quarantine snooze` (F300), `rhx roles mech cost`, and `rhx init`, bare or with `--hooks` (F225) · a read of any file of that guard's own role, a package's too · an edit or a write of one file in that role's dir where the role is this repo's, in its mod dir, or `.agent/budget.mech.yml` |
| it is quarantined by hand, with a reason and no strike | `quarantine get`, `quarantine del`, `quarantine snooze`, and `rhx roles mech cost`, no more |

a command passes as a whole call by itself; a read, an edit, or a write, by the brain's own file tools. a guard that ran and denied one, or asked, is obeyed, on
a cure too: a cure lifts the broken guard's denial alone. and no hook, however slow, costs a guard its denial: each is ended before the
brain would end them all (F168), a hook whose watch is alive but stuck too (F204).

## .baseline

the permission guard breaks `time.wall` and is cancelled: the bash call it guards is denied, with the cancel named in the
reason.

## .boundary cases

- a quarantined guard over every call: the seat runs `quarantine del`, it passes, and no human is needed (F77, F105)
- a guard over every tool that crashes on a typo, by a syntax error, an unknown command, or a trap that ends it with 2: the seat's edit of that guard's
  file passes, an edit of any other file is denied (F198, F207)
- an installed guard whose skill is not there as it runs (a checkout without its file, a link that leads nowhere, an older install), in either form: denied and named; the edit of its
  `mech.yml` and `rhx init` pass (F231)
- a typo in a guard's own trigg, in its `invoke` or its `filter`, and an init then: the trigg is skipped, a fault with its line, and the guard as it was installed stays, and denies (F230)
- a typo in the `mech.yml` of a guard's role, or in a mod of it, or a package that won't load, and an init then: the guard is still there, and still denies, a crash of its own
  included (F230); so too where the role declares it in the older place as well (F247)
- an `rhx init` told to leave hooks out: each hook stays, and it says so (F250)
- a repo that forbids `hook://brain.onTool` in its tracked file, with a reason: its guards go at the next init, each named. it is a choice someone wrote down, never a slip (F297)
- a guard whose skill is named a keeper, by its role or by a mod, whichever place declares the hook: its verdict is read as any guard's, since a verdict must never be a word that may be dropped (`a012`), and everywhere else that skill is a keeper (F287, F291)
- a guard whose skill file was moved within its role, with no init since: it judges, under its own budget (F246)
- an installed guard whose call was edited in its role since, with no init after it, in this worktree or in a fresh one: it still denies, a crash of its own included (F236)
- the same guard, after an init that wrote its line anew, repaired the lines beside it, or found it declared in both places: it still denies (F245)
- a guard whose role this repo has no more (uninstalled, dropped by its package, or its `mech.yml` deleted): it denies till the next `rhx init`, which passes, and takes it away (F243)
- a guard of the older form that is a wider shell line, whose `rhx` call is stopped or refused: denied, whatever the line ends with, and its cure passes (F244), with a disk key on that line too (F326). where that call ends by itself, on a box with no limits too, or with a process left behind: the line's own verdict (F246)
- a repo that declares many actors: the same for a clone of each, by the guards of its own actor's roles (F235)
- a guard whose own program ends it with 2 and none of those words, as `grep` on a file that is gone: read as a verdict, and obeyed. the way out is a clone
  without that role, or a person
- a sound guard quarantined by hand: `del` passes, an edit of its file is denied (F213)
- two guards broken at once: a cure of either passes
- a package's guard: the seat reads the published file, and cures it here by a mod that shadows it, with the `boot.yml` that names the role; its package is where
  the fix goes for good
- a guard that denies, beside a hook whose watch is stopped by `kill -STOP`: the denial stands (F204)
- a guard that exits 0 and says naught: allowed, as each guard does today (F154)
- a guard that exits 0 and asks by json: the human is asked, beside a broken guard on a call that cures that one too (F222)
- a guard that crashes, exit 1 or by a signal: denied, with its stderr. one still declared under `hooks.onBrain`: passed, as today, at
  its timeout too (F158)
- a guard that is a plain command, past a budget someone wrote, or quarantined: denied, and what cures it passes, as for any guard (F304)
- a guard whose watch died as it ran: denied, with `lost` as the reason (F160)
- a guard whose watch never began, on a box that can't run it: the guard runs with no limits, and its own verdict is kept, so such a
  box denies naught that the guard would allow (F167)
- a hook with no budget that hangs, beside a guard that denied: the hook is ended first, and the denial stands (F168)
- seven tool calls at once, on a guard with room for two: each waits its turn, all seven are judged (F157)
- a lint hook with no room to run: skipped, and the edit goes on

## .break paths

- a cancel path that treats every hook as skippable · a hung peer that takes a denial down with it · a guard that denies its own cure · a crash read as "the guard said no" · an `ask` or a `deny` read as an allow · a cure that opens an edit of any file but the guard's own · a denial that never says what
  passes · a skipped hook with no word · an init that takes a guard away, since its role had a typo · an edit of a guard's call that opens the guard till the next init

## .demo

`case=5` [t3]
