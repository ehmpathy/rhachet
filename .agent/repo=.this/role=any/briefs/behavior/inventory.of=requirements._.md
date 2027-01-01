# inventory.of=requirements

> **every behavioral requirement rhachet has promised, each one clamped and each one proven. an entry
> here is never dropped — see `rule.forbid.dropped-behavioral-requirements`.**

## .what

one file per requirement (`inventory.of=requirements.case=<n>.<slug>.md`), save those that a constraint carries (see `.carried by constraints`). each entry names:

- **the requirement** — the observable behavior, in the words a human would check it by
- **the clamp** — the code that enforces it, by path
- **the proof** — the test that fails if the behavior regresses, by path
- **the source** — who asked for it, and when

## .why

a requirement that lives only in one behavior's wish is lost the next time a design question gets
"answered from code". measured 2026-10-02: `rhx init --roles -xyz` was meant to drop `xyz` from the
`prepare:rhachet` entry, and the `v2026_07_07.fix-rhx-init` vision closed that question as "flags act
on the passed specifiers". the removal unlinked `xyz` while the next `npm install` linked it back.
no test failed, because none asserted the requirement.

an inventory outlives any one behavior: a new design reads it before it reshapes a surface, and a
reviewer checks a change against it.

## .the inventory

| # | requirement | status |
|---|---|---|
| 1 | 🔴 [`rhx init --roles -xyz` drops `xyz` from `prepare:rhachet`](./inventory.of=requirements.case=1.init-removal-drops-from-prepare.md) | proven |
| 2 | [an init role delta reaches every actor delta'd from the ambient set](./inventory.of=requirements.case=2.init-delta-reaches-delta-actors.md) | proven |
| 3 | [`rhx enroll claude --roles -driver` drops driver](./inventory.of=requirements.case=3.enroll-roles-subtract.md) | proven |
| 4 | [`rhx enroll claude -driver` is an alias of `--roles -driver`](./inventory.of=requirements.case=4.enroll-bare-delta-alias.md) | proven |
| 5 | [the default peer reviewer brain is `openrouter/deepseek/flash`](./inventory.of=requirements.case=5.default-peer-reviewer-brain.md) | proven |
| 6 | [rhachet's locks use `with-simple-mutex`](./inventory.of=requirements.case=6.locks-use-with-simple-mutex.md) | proven |
| 7 | [a brain dir holds one answer, rhachet's — no kept-aside copies](./inventory.of=requirements.case=7.no-kept-aside-one-answer.md) | proven |
| 8 | [role inits meet the split layout: `settings.of.repo.json` always present, the layout before the inits](./inventory.of=requirements.case=8.role-inits-meet-the-split-layout.md) | proven |
| 9 | 🔴 [a clone loads no hook from a role it is not enrolled in, from any settings layer](./inventory.of=requirements.case=9.clone-loads-only-its-roles-hooks.md) | proven |
| 10 | [a clone's boot is a byte-stable, whole prefix the brain caches](./inventory.of=requirements.case=10.boot-prefix-is-cache-stable.md) | proven (integration by default; the journey's cache clamps on `BRAIN_LIVE_SCOPE=all`) |
| 11 | [a boot edit reaches every clone spawned after it whole, and a live clone at its next compaction](./inventory.of=requirements.case=11.boot-edit-reaches-the-next-spawn.md) — amended 2026-11-17 | partly proven — the write half: `blackbox/cli/enroll.acceptance.test.ts` case2 (owns the system prompt), `src/domain.operations/boot/genActorBootSpawned.integration.test.ts`; the re-read half: `rhx boot.compact.probe --door add-dir` by hand, the journey [t4] on `BRAIN_LIVE_SCOPE=all` only; owed: the resume carry-over (F7 dream) |
| 12 | [a cold fleet of one boot writes the boot to cache once, not once per clone](./inventory.of=requirements.case=12.a-cold-fleet-writes-the-boot-once.md) | proven (acceptance, stub clones); live owed |
| 13 | [two repos that ship one role slug both boot — neither is dropped](./inventory.of=requirements.case=13.same-slug-roles-boot-apart.md) | proven |
| 14 | [a mod shadows, adds, and nots the files of a role it consumes](./inventory.of=requirements.case=14.mod-shadows-adds-and-nots.md) | proven |
| 15 | [a typo in a mod is refused, never read as an add or a quiet no-op](./inventory.of=requirements.case=15.mod-typo-is-refused-never-an-add.md) | proven |
| 16 | [a clone of a modded role sees a notice, and a tag on each modded resource](./inventory.of=requirements.case=16.modded-role-boots-with-notice-and-tags.md) | proven |
| 17 | [a pinned mod pesters at the upgrade, the boot, and the stop once its role moves off the pin](./inventory.of=requirements.case=17.mod-version-pester-at-upgrade-and-boot.md) | proven 2026-11-17, as amended (F23 reversed to (a)) |
| 18 | [a boot skips a stale modded view, and names `rhx init --hooks`](./inventory.of=requirements.case=18.stale-modded-view-fails-the-boot.md) — amended 2026-12-29 | proven on main (#846) |
| 19 | [a `not` of a skill a role hook invokes is refused at render](./inventory.of=requirements.case=19.mod-not-of-a-hook-skill-is-refused.md) | proven |
| 20 | [a mod out of scope is refused — its files, its mode, and its `of:`](./inventory.of=requirements.case=20.mod-out-of-scope-is-refused.md) | proven |
| 21 | [a refused mod is skipped, and fails no actor](./inventory.of=requirements.case=21.refused-mod-fails-only-its-actors.md) — amended 2026-12-29 | proven on main (#846) |
| 22 | [a `.md.min` rides with its `.md` in a mod](./inventory.of=requirements.case=22.mod-min-rides-with-its-md.md) | proven |
| 23 | [`.agent/repo=.mods` is a reserved slug — no supplier, no role, no scan](./inventory.of=requirements.case=23.mods-dir-is-no-supplier.md) | proven |
| 24 | [a deleted mod returns the role to its published layout](./inventory.of=requirements.case=24.deleted-mod-returns-the-published-role.md) | proven |
| 25 | [`roles cost` marks a modded role, and a mod arms the one stop sweep](./inventory.of=requirements.case=25.modded-role-marked-arms-the-stop-sweep.md) | proven 2026-11-17, as amended (F23 reversed to (a)) |
| 26 | [a shadow skill runs beside its published peers](./inventory.of=requirements.case=26.shadow-skill-finds-its-published-peer.md) | proven |
| 27 | [an enrolled clone sees the human's keybindings](./inventory.of=requirements.case=27.clone-sees-the-humans-keybindings.md) | proven (integration, acceptance, live haiku) |
| 28 | [a plain `claude` at the repo root loads the repo actor's settings](./inventory.of=requirements.case=28.plain-claude-loads-repo-settings.md) | proven 2026-10-16 · real-claude rerun owed |
| 29 | [the home `CLAUDE.md` never loads in a repo session, plain or enrolled](./inventory.of=requirements.case=29.home-claude-md-never-loads-in-a-repo.md) | proven 2026-10-16 · real-claude rerun owed |
| 46 | [what a skill starts counts as its own, wherever a tool of the box puts it](./inventory.of=requirements.case=46.moved-work-counts-as-the-skills-own.md) | proven |

## .carried by constraints

requirements 30 to 45, 47, and 48 are the constraints of `roles.mech`. each has a single home there, and each one's proof test cites its number. so each is a pointer here, and no file. the constraints are in [one tree](./domain=roles.mech/inventory.of=constraint._.md).

| # | requirement | carried by | status |
|---|---|---|---|
| 47 | a budget limits an invocation's disk use | `g001`, `i008`, `a004` | owed |
| 48 | every trigg declares in one frame | `i015` | owed |
| 30 | a sock filters the events of its source | `i019` | owed |
| 31, 45 | a keeper is a skill, and its process lives on in one box that needs no line from its author | `i010` | owed |
| 32 | a role's cost reads whole, or as its boot and its mechs apart | `g004` | owed |
| 33 | a role of `repo=.this` declares its own hooks, crons, socks, and keepers | `i015`, `g001` | owed |
| 34 | a budget has a sum, a default, and a maximum | `i003`, `i004`, `i005` | owed |
| 35 | a sock's source is the command that gets its events | `g007` | owed |
| 36 | the keyrack daemon stays as it is | `i010` | owed |
| 37 | what fails a role package's build | `g008` | owed |
| 38, 40 | a quarantine is picked by skill, trigg, and clone, and any actor lifts it with one `del` | `i009`, `g003`, `g004` | owed |
| 39 | 🔴 enrollment is never blocked: `rhx init`, `rhx enroll`, or a brain's boot | `i020` | owed; mods proven on main (#846) |
| 41 | 🔴 a fault blocks only the one who can fix it | `i021` | owed; a boot over budget proven |
| 42 | every skill and every trigg has one address | `i002` | owed |
| 43 | no limit unless someone wrote one | `i003`, `i013` | owed |
| 44 | what can't be limited is warned about, and a lift is always allowed | `a001`, `i001`, `i016` | owed |

## .how to add an entry

- a wish, a vision, or a human states a behavior → it gets an entry the same day, status `owed`
- an entry turns `proven` only when its proof test exists and passes, cited by path
- to change what an entry requires, the wisher amends the entry; a design, a review, or a refactor
  never does it alone

## .see also

- `rule.forbid.dropped-behavioral-requirements` — the rule this inventory serves
- `../../../role=user/briefs/actors/inventory.of=experience._.md` — the convention this follows
