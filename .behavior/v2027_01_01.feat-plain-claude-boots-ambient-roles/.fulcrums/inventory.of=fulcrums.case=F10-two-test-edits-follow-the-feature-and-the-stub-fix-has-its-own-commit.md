# F10 — two test edits follow the feature, and the stub fix has its own commit and reason

**the fork:** treat a widened `toEqual` and a re-snapped hook timeout as changed criteria that need a decision, or as the consequence of the feature and a defect fixed at its cause.

**taken:** the consequence. (1) the case=29 title said `settings.of.repo.json` has "only the claudeMdExcludes". the requirement itself (`inventory.of=requirements.case=29`) says the file lists the home `CLAUDE.md` in `claudeMdExcludes` and that every other key stays; it never bars a key. the wish asks for a plain claude that boots the ambient roles, and the vision's contract table names the two keys (`agent`, and the `Agent(ambient)` deny) that carry it. the test is still an exact `toEqual`, so it is stricter, and its title says what the file now has. (2) the hook timeout in the grove snapshot changed from `{ "seconds": 65 }` to `65` because the mock brain supplier wrote a duration object, which a live claude refuses as a settings error (measured in the yield). that fix has its own commit with its reason (`cont(boot): the test brain supplier writes a hook timeout claude can read`), and the yield's snapshot table names it.

**rework:** clean — each edit reverts alone.

**confidence 75%:** the lane reads "only" in a test title as a locked promise; the inventory entry it would lock says otherwise.

**where:** 5.3.verification, round i004, lane r12.

**verdict:** open, taken as built above.
