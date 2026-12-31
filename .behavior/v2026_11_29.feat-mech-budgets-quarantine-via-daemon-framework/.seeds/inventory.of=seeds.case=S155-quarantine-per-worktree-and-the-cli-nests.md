# S155 — a quarantine is per worktree, the key is `keeper`, and the cli nests

## .said

2026-12-29, on the proposal in plain words and its three trees:

> every worktree? or per worktree?
> - Three strikes in an hour: it's benched in every worktree until someone lifts it. Anyone can, clones included.
> ; cause cant it vary per worktree?

> we already said keep.reason -> keeper.reason; leaves one process up on purpose (`keep: { reason }`)

> why wouldnt we nest hooks|crons|socks under triggs next to skills in rhx roles?
> and keepers under skills ?

> what are the exceptions?
> i011 no rhachet process lives between runs (two named exceptions)

> what?
> i017 socks: only a sound event from the box's own user starts a run

> why arent the assumptions and guarantees broken down within subdirs too? shouldnt they be in the same domain subdirs as
> the invariants? just with different prefixes ?

on the answers to these:

> yes. also, amend the wish to clarify the updates. and fix the old screenshots and etc

> and yes, do that one tree in the docs

> quarantine per worktree by default or only

> maybe skills get --where keeper ?

> or nah skills keepers get|del makes sense actually

## .settled

- three strikes quarantine a skill on a trigg in the one worktree they happened in. each worktree has its own branch, so its
  own version of the skill
- the key is `keeper: { reason }`
- the cli nests as the domain does, and the flat forms are gone: `rhx roles skills keepers`, `rhx roles triggs
  hooks|crons|socks`
- `[i011]` and `[i017]` are said plainly, with no exception named
- one tree has every constraint: invariants, assumptions, and guarantees, under the same subdomains
- the wish is amended to match, and the pictures are taken again

## .best guesses, told to the wisher

- by strikes, a quarantine is per worktree **only**: no key widens it. by hand, `quarantine set` with no `--tree` reaches
  every worktree, as each flag left out means all (F120)

## .landed

- `appendix/settled.docs-pass.md` .21 to .25
- `0.wish.md`, with the prior version at `archive/0.wish.before-S155.md`
- `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech/inventory.of=constraint._.md`, `[i009]`, `[i011]`, `[i017]`
- F58 (superseded in part), F111, F120
