---
rework: clean
revoke: two-way
---

# F365 — a faulty file keeps its last whole words, not its last lines

- **the fork:** F230 says a role with a fault keeps what it last had. the blueprint did that by a copy of its lines from the old flat file. or the text of each manifest is kept as it was last whole, and is parsed again
- **taken:** the text, in `.agent/.cache/repo=rhachet/skill=mech/manifests.last.json`, one per file, a role's own and a mod's apart
  1. a file hidden whole → all its last words. hidden in part → its words now, and each skill, keeper, and entry it had before and shows no more
  2. a text is kept only as it is whole, so a fault never writes over the good one
  3. a word from last time has no line, so a fault found in one is not told twice
- **why:** a line in the flat file is already chosen: the repo's caps are in it. so a cap written in a storm, while a role is broken, would not bind that role. and an old line has an old `key` order to turn into the new one. words have neither problem
- **what it costs:** one more file in the cache; a second parse, for a faulty file alone
- **confidence:** 94%. what I may have wrong: in the `part` case an entry taken out in the same edit as the slip stays till the slip is mended
- **where:** `src/domain.operations/mech/budget/{setMechBudgetsFile,getAllMechTextsLast}.ts`, `src/domain.operations/mech/manifest/as{Role,Repo}MechFileKept.ts`; the blueprint's contracts 5 and 7
- **verdict:** null
