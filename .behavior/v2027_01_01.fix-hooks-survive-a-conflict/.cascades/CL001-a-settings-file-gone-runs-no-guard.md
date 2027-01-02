---
from: dimensional-decomposition/r001/blocker.2
repo: ehmpathy/rhachet
task: null
hazardous: no
pointless: no
bothersome: no
---
# a settings file that is gone runs no guard, in silence

with no `settings.of.repo.json`, claude loads no hook at all, so no dispatcher runs and no guard fires.
naught reports it. this route cannot see it: every cure here runs inside the dispatcher, which does
not start.

- hazardous: no. this change makes it no more reachable. no merge of two role upgrades deletes the file; only a hand `git rm` or a side that deleted it does
- pointless: no. the repair sits outside the dispatcher, and needs its own design
- bothersome: no. naught this route makes is redone by it

**where**: the spawn of a clone (`rhx enroll`) and the layout findsert of `define.brain-dir-layout-is-one-for-every-actor`, which writes `{}` when the file is absent

**the shape of the repair**: at spawn, or at the layout findsert, a settings file that names no dispatcher hook while roles with hooks are linked is a fault to say aloud: the findsert writes the hooks, never a bare `{}`, and `rhx enroll` warns in one line. it never halts an enroll (`rule.forbid.content-checks-that-halt-enroll`)
