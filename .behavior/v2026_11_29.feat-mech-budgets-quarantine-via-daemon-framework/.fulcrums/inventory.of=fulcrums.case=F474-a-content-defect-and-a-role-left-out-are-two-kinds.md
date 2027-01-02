---
rework: clean
revoke: two-way
---

# F474: a content defect and a role left out are two kinds

- **fork**: main and this branch each made a boot survive a fault of a role, in its own way. main sets one bad file aside, boots the rest of that role,
  and prints a receipt. ours leaves the whole role out, and names it. (a) main's alone; (b) ours alone; (c) both, each for its own faults
- **taken**: (c)
  - a fault inside a file is main's: an orphan `.md.min`, a copy of the cache boundary, a `boot.yml` that can't be parsed. the role still boots
  - a role whose render throws all the same is ours: one that is not linked, or a focus it no longer has. it is left out, and named
- **why**: main's keeps more of the role, so it goes first wherever it can. it has no answer for a role with naught to render, and there a throw would
  stop an enroll, which `[i020]` forbids
- **what it changes**: a `boot.yml` with a typo no longer costs the clone that role. it boots by paths alone, and the stop asks for the fix
- **one difference kept**: main refuses an enroll where a recorded focus is gone. ours boots the role's peers, and names it
- **the numbers**: requirements 28 and 29 are main's. ours of those numbers are 47 and 48
- **rework**: clean, since each has its own type and its own lines
- **revoke**: two-way, since no one matches on either text yet
- **confidence**: 90%. a third kind of fault may show that one type could carry both
- **where**: `setBrainDirBoot`, `getOneRoleBootOrSkipped`, `syncAndReportBrainDirBoots`, `invokeEnroll`, `genOneRepoThisBootBudgetVerdict`
