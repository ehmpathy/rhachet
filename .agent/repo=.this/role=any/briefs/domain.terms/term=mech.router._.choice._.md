# domain.term: router

term.chosen   = router
term.kind     = noun
term.boundary = mech
term.status   = DECLARED
term.synonyms.forbidden:
- dispatcher (`brain.hooks.dispatch` is one part of it)
- bus
- scheduler (an os tool)

## .what

**the half of the mech framework that picks what runs, and when.** a trigg's route is its `source`
(what fires it), its `filter`, and its `invoke`. the other half is the budget, which caps what each invocation may use and answers an
invocation past it. the two meet in one trigg entry, and each works without the other: a skill called by hand has
a budget and no route; a trigg with no budget of its own is routed all the same.

## .refs

- `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech/catalog.of=mech._.md`

## .reason

- `term=mech.router._.choice.reason.md`
