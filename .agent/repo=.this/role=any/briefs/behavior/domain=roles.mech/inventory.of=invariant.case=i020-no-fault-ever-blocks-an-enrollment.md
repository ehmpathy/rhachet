# i020 — no fault ever blocks an enrollment

## .statement

no fault of a role, a mod, a `mech.yml`, or the box blocks `rhx init`, `rhx enroll`, or a brain's boot. each exits 0,
whatever is broken. why: a clone is what fixes a fault; block its enrollment, and only a human can.

- **the smallest broken part is skipped, and all the rest installs.** the part is one budget value, one trigg, or one mod.
  the skip names the part and its fix, on init, on enroll, and in the boot
- **a skip takes naught away.** a role, a trigg, or a keeper that can't be read keeps what it last had here, till it is fixed (F230). a budget value is the one exception: a typo there
  leaves that key to the next layer, so a wrong budget never ends an invocation (`[i003]`)
- **the stop is where it is named, until it is fixed.** the first stop of each turn is refused, with each fault and its
  fix. a later stop of that turn is refused for what is new since, and for naught it was told already, so a fault no clone can fix never loops it (F255)
- **a fix clears its fault at the next stop**, with no new enroll. where the fault kept a trigg from its install, its fix ends with `rhx init`, and the stop after the fix says to run one, till one has installed it (F217)

## .baseline

a role of `repo=.this` has one trigg with a key outside the five, and one budget value with no unit. `rhx enroll` exits 0:
the trigg is skipped, the value is ignored, each is named with its fix, and every other trigg of the role installs. the
clone's first stop is refused, and names both. the clone fixes the two: the next stop names neither, and says to run `rhx init` for the trigg. it does, and the stop after is clear.

## .boundary cases

- a `mech.yml` that does not parse, or this repo's mod of it: its guards still deny, its keepers stay up and unstruck, its budgets bind, and its crons, socks, and owed events stay (F230)
- one trigg that is broken (a key outside the five, a filter that won't compile, an `invoke` that is more than one `rhx` call, or for which `rhx` finds no skill, or two): it is skipped, a fault with its line. each trigg that was
  installed and that the file has no more stays, since no one can tell which the broken one was (F230)
- a `mech.yml` that does not parse, of a role never read here: none of its triggs install, and its skills run under the repo's
  `.agent/budget.mech.yml` where there is one
- the repo's own `.agent/budget.mech.yml` that does not parse: each limit it last gave still binds, on the invocations alive too; one never read here gives none (F230)
- a repo that declares its actors in `.agent/actors.yml`, with a role whose package won't load: named, exit 0, and a brain of each actor boots, with what that role last had (F235)
- a clone of an actor with no hooks of its own yet, as such a role can't be read: it takes that role's hooks from the worktree's; with none there, the role is named, and the brain boots (F230)
- a role package that is absent, or that will not load or link: named; what it had here stays, `rhx init` exits 0, and the other roles install
- a box with no delegated cgroup, no user timer, or no linger (ci, a container, an ssh login): `rhx init --mechs crons`
  exits 0, and the crons are skipped and named
- a `mech.yml` behind a link that leads nowhere, as while its package is mid-upgrade: a fault, named with `rhx init` as the fix. what it last had stays (F216, F230)
- a package that isn't installed at all, as after a checkout: named with this repo's own install as its fix, never `rhx init`; that install passes a guard of that role, which denies all else (F275)
- an `.agent/actors.yml` that can't be read, or names an actor no one can find, is outside this invariant: it is no role's fault, but the word on who the actors are. `rhx init` and an enroll refuse it before their first write, exit 2, as they did before mechs, and each stop of a clone that is up
  names it, with its cure: an edit of that file, or this repo's install where an actor's package isn't there. a guard that broke lets that cure pass (F274; whether that refusal should go is the wisher's to say)
- a role someone took out (its package uninstalled, or a new version without it): no fault. an init takes all of it away, exit 0 (F243)
- a checkout whose settings were written by a newer rhachet than the one installed there: each brain boots (F242)
- a clone enrolled with `-p`: its stop is never refused by a word of rhachet's, so its one answer is whole (F241)
- a kind left out by `--mechs -crons`: no fault, and named by no stop (F217). `--mechs -socks` after it leaves out both
- a `prepare` that still says `rhachet init --hooks`, alone or beside `--mechs`: taken, exit 0, with one line that it is no longer needed (F225)
- a box whose systemd doesn't answer: `rhx init` ends soon after, exit 0, and names what it could not install; the stop asks for an init till one has (F229)
- a mod with a fault: the mod is the part skipped; the role it changes installs as written
- a fault that no one here can fix (a package's role, in a repo that uses it): named by `rhx init`, exit 0, and by no boot and no stop (`[i021]`)
- a stop already refused once in a turn: no fault it was told is named again that turn; one that came since is, once, and so is a strike (F238, F255)
- a role whose package was installed at a new version with no init since: a fault, and a bare `rhx init` links it again (F252)
- the crons and socks of a new clone, on a box where systemd is slow: set in the background, so the brain's boot never waits on them (F203)
- an enroll called by a skill with a disk key: exit 2, with the fix. no fault is at play: that invocation may write in its own dir alone, and no brain could boot in there (F212)

## .break paths

- a role's fault that turns a nonzero exit on any of the three · a skip that names no fix · a fault that drops a sound part
  beside it, or what was there before it · a stop that refuses each time, for a fault no clone can fix · a fix that needs a new enroll to be seen

## .demo

owed: one per fault. `init`, `enroll`, and a boot each exit 0; the sound parts install; the skip names the fix; the stop is
refused once per turn and fault until it is fixed
