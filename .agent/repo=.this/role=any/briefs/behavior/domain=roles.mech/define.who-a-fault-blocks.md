# define.who-a-fault-blocks

> **a fault blocks only the one who can fix it, at the last moment before it reaches someone else.** whose role it is
> decides which check that is. `rhx init`, `rhx enroll`, and a brain's boot never block, in any column: each exits 0,
> skips the smallest part that is broken, and names it with its fix. one refusal is older than mechs and stays: an
> `.agent/actors.yml` that can't be read.

## .who can fix it

| | a package's role, in its own repo | a role of `repo=.this` | a package's role, in a repo that uses it |
|---|---|---|---|
| who can fix it | its author, before a release | anyone here, now | no one here |
| what blocks | `rhx repo introspect`, in the build: exit 2, which names the role, the file, and what to add | an enrolled clone's stop, once per turn and fault | naught |
| what only names it | — | `rhx init`, `rhx enroll`, the boot | `rhx init` alone |

- the first stop of each turn is refused with each fault and its fix, until it is fixed. a later stop of that turn is refused for what is new since, once, and never for what
  it was told already, so a fault no clone can fix never loops it. a fix clears the next stop, with no new enroll; where the fault kept a trigg out, its fix ends with `rhx init`
- a strike that no invoker saw, on a hook, a cron, a sock, or by a kill in a keeper's box, refuses one stop, the first of its turn or a later one, and is told once
  (`../domain=roles.mech.budget/define.strike-and-quarantine.md`)
- a **notice** refuses naught. at a stop, only the person at the terminal sees one, since claude passes a stop's text to no brain unless
  the stop is refused. the person sees it at a refused stop too, beside the refusal, and beside what another stop hook has to say to them. the clone reads the same words on the stderr of the
  invocation that met the fault, and at its next boot where it is still so. what befell one invocation, a record that was lost or an invocation no limit could bind, is told once more after that invocation, by the first stop or boot
- a package's fault is told at no boot and no stop of a repo that uses it, since no one there can mend it (`../../rule.forbid.consumers-who-suffer-for-supplier-sins.md`). its own build refuses it,
  and `rhx init` names it, with what binds meanwhile
- a clone enrolled with `-p` is stopped by none of these and told none: it has one answer to give. the next clone here is told
- a role that someone took out, its package uninstalled or a new version without it, is no fault: `rhx init` takes all of it away
- a repo with an `.agent/actors.yml` is no exception: each line here is so for a clone of any actor it declares
- **a fault takes naught away.** a role, a trigg, or a keeper that can't be read keeps what it last had here, till it is fixed: a guard still denies, a keeper stays
  up. a budget value is the exception: a typo there leaves that key to the next layer
- a mod's fault is the repo's own, whoever's role it changes: the `repo=.this` column
- a clone is what fixes a fault, so a block on its enrollment would leave only a human to fix it

## .each fault

| the fault | a package's role, in its own repo | a role of `repo=.this` | a package's role, in a repo that uses it |
|---|---|---|---|
| no `boot.yml` | the build fails, save for a role with naught to boot | the stop is refused, and names the file to add; a role with no brief and no skill has naught to boot, so it owes none | silent; `rhx roles cost --all` names it to whoever asks |
| no token budget (`budget.tokens`) | the build fails | `rhx init` adds one and says so: `5000`, or what the boot weighs now where that is more, so an upgrade refuses no stop | silent; `rhx roles cost --all` names it to whoever asks |
| a skill or a trigg that no budget of its role reaches | the build fails | `rhx init` and `rhx roles mech cost` name it, and the stop doesn't; the repo's `.agent/budget.mech.yml` applies where it exists, else its invocations are measured only; `rhx init` writes no budget | the same applies; `rhx roles mech cost` names it |
| a boot over its budget | the build fails | the stop is refused | silent; `rhx roles cost --all` names it to whoever asks |
| a boot that can't be made: a `boot.yml` that will not parse, or a file of it that can't be read | the build fails | each boot is written without that role, and `rhx init`, or an enroll, names it; the stop is refused, till it is fixed and `rhx init` has run | each boot is written without it, and named by the init or the enroll alone |
| a `mech.yml` that will not parse | the build fails on any `mech.yml` written by hand, since a package's is generated from its build | the role keeps what it last had: hooks, budgets, keepers; its crons, socks, and owed events stay, and run naught. one never read here installs no trigg, and its skills run under the repo's `.agent/budget.mech.yml`, where there is one; the stop is refused | the same, named by `rhx init` alone, and no stop is refused |
| a broken trigg: a key outside the five, no `filter`, a filter that won't compile, an `invoke` that is more than one `rhx` call, or for which `rhx` finds no skill, or two, a repeat of another | the build fails; an `invoke` that names another `--repo` is not judged there | that trigg is skipped, and the rest install; each one that was installed and that the file has no more stays, since no one can tell which the broken one was; the stop is refused | the same, named by `rhx init` alone, and no stop is refused |
| a hook under `hooks.onBrain` that is no single `rhx` call of a skill: `bash <file>`, `node -e`, a wider shell line | the build fails, and prints the move; an `rhx` call there passes | it runs, under each budget that reaches it, with strikes and a quarantine as any hook; `rhx init` names it, and no stop is refused for its form | it runs, the same |
| a broken budget value: mistyped, no unit, or where it may not sit | the build fails | that value alone is ignored, and the next layer's binds; its skill runs, its trigg installs; the stop is refused | the same, named by `rhx init` alone, and no stop is refused |
| a budget value above its maximum, a mod's too | the build fails | it is lowered to the maximum; the stop is refused | the same, named by `rhx init` alone, and no stop is refused |
| a keeper with no `reason` | the build fails | its `keeper` key is ignored and named, so what a new one leaves is an orphan; one that was a keeper here stays one; the stop is refused | the same, named by `rhx init` alone, and no stop is refused |
| a role's link that leads nowhere, as in a package upgrade | not a fault of the role | its `mech.yml` can't be read, so it keeps what it last had, as one that will not parse; the stop names it, and a bare `rhx init` cures it: each init links its roles again | the same |
| a cron, a sock, or a `triggs` hook that is declared and not installed: fixed or new, a hook whose call was edited, or a sock whose filter was, with no init since | not a fault of the role | each turn's stop is refused, and says to run `rhx init`, only where this box can wake it; one left out on purpose, `--mechs -crons`, is named by no stop | the same |
| a woken invocation with no `time.wall` that hangs, and blocks its trigg | not a fault of the role | each turn's stop is refused, and names the invocation, how much waits, and the cure: a `time.wall`, then `rhx init`, which gives it that wall too, and says when it ends | the same |
| an event still `kept` 10 minutes after it was set, with no wake at it | not a fault of the role | each turn's stop is refused, and says how many wait, why, and `rhx init` to have them served; after a bad try, to cure what that invocation printed first | the same |
| a systemd that doesn't answer an init | not a fault of the role | `rhx init` ends soon after, exit 0, and names what it could not install; each turn's stop asks for an init, till one has | the same |
| the repo's `.agent/budget.mech.yml` that will not parse | not a fault of the role | each limit it last gave here still binds, on the invocations alive too; one never read here gives none, and the roles' own budgets apply alone; what it forbade stays forbidden; the stop is refused | the same |
| a trigg under that file's `triggs:` with an address that is unknown, said twice, or under another kind; both `budget` and `forbid`, or neither; a `forbid` with no `reason` | not a fault of the role | that trigg alone is skipped; the stop is refused | the same |
| a trigg the repo forbids, still installed, with no init since | not a fault of the role | each turn's stop is refused, and says to run `rhx init` | the same |
| a mod that names no trigg | not a fault of the role | the mod is not applied, and the role runs as published; the stop names it | the same |
| a mod that will not parse | not a fault of the role | the role keeps what it last had, mod and all; the stop is refused | the same |
| a role package that is absent, or that will not load or link | not a fault of the role | named; what it had here stays, its hooks too; the rest installs. where it is not installed at all, the fix named is this repo's own install (`pnpm install`, or `npm install`), and that call passes a guard of that role | the same |
| an `.agent/actors.yml` that can't be read, or that takes an actor from a package that isn't installed | not a fault of the role | what each role had here stays, and the tree's crons and socks run naught; the stop is refused, with the one cure for it: an edit of that file, or this repo's own install. a broken guard lets that cure pass. `rhx init` and an enroll exit 2 with its fix before they write aught, as they did before mechs | the same |
| a box with no timer or socket units (ci, a container) | not a fault of the role | crons and socks are not installed; hooks and skills are; `rhx init --mechs crons` exits 0 and names the skip | the same |
| a box with no delegated cgroup (ci, a container, an ssh login) | not a fault of the role | invocations go on unwatched: the record says `unwatched`, and where a budget reaches the invocation, one stderr line names the fix, and the next stop, or a boot before it, names it once; a quarantine marker still refuses | the same |
| a limit this box cannot keep (a disk key on an old kernel) | not a fault of the role | the skill runs, its other limits bind, its record names the key, and the next stop, or a boot before it, names it once | the same |

## .the release gate

the first column is the one list of what fails a package's build, and each brief cites it rather than repeats it: no
`boot.yml`; no `budget.tokens`; a skill or a trigg that no budget of its role reaches (a keeper is a skill, so it needs
one too, and so does a trigg that calls another package's skill); a hook that is no single `rhx` call of a skill; and each fault that `rhx init` would ignore or skip, which are the faults above with a build that fails. it is the
one place a budget is demanded: rhachet ships no default, so a role not yet released has no limit until its author, or the
repo, writes one.

- a `repo=.this` role is no package, so it has no build to fail: the stop is where its fault meets its author
- a boot over its budget is also checked at every stop, by `rhx roles cost --all --when hook.onStop`

## .where each limit is said

- the layers that pick a value: `../domain=roles.mech.budget/define.mech-yml-layers.md`
- the strikes and the quarantine that follow a breach: `../domain=roles.mech.budget/define.strike-and-quarantine.md`
- what a clone does when the fault is rhachet's own: `howto.recover-when-rhachet-is-at-fault.md`
- why enrollment is never blocked: `../../rule.forbid.blocks-on-enrollment.md`
