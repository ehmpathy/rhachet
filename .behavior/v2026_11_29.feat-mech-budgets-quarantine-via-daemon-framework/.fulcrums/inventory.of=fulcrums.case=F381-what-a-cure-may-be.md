---
rework: clean
revoke: two-way
---

# F381: how strictly a cure is read

- **the fork:** contract 20's table says which calls still pass a guard that failed. it leaves open how a path and a command are read.
- **taken:**
  - a path is judged by where it leads, each link followed. one with a `..` in it, and a link that leads nowhere, are no cure.
  - a read in a package's role goes by where that role's own links lead: its skills and its briefs, never the rest of that package.
  - an install is this repo's own, word for word, run at the root of the worktree. in another dir it would run that one's steps.
  - `npx rhx …`, or `rhx` by a path, passes inside the worktree alone, since elsewhere it is some other program. a bare `rhx` verb passes anywhere.
  - a marker that can't be read opens the verbs alone, as one set by hand does.
- **weighed:** a looser reader would save a clone a retry. each denial prints what passes, so the retry is cheap, and a guard that is open too wide is not.
- **confidence:** 92%
- **where:** `quarantine/{getAllMechCures,isMechCureCall,asMechCureAsk,asMechCureLines}.ts`
- **verdict:** null
