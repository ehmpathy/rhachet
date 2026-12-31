# tombstone: the v0 stitcher

> rhachet's first harness. it is gone from the code. this says what it was, why it went, and where to read it, for whoever takes up the control of a brain's context again.

## .what it was

a skill was a typed route of **stitchers**, run step by step over **threads**.

| part | what it did |
|---|---|
| a step | `COMPUTE` ran procedural logic; `IMAGINE` asked an llm |
| a combo | `ROUTE` in sequence · `FANOUT` in parallel, then one join · `CHOICE` by a condition · `CYCLE` until a halt |
| a thread | one per role, each with a context and a list of stitches of its own |
| `enweaveOneStitcher` | ran any of them, one contract for a step and a combo alike, and left a trail |
| `RoleSkill` | a stitcher with a slug, a readme, and a parser for its cli args |

## .why it went

rhachet moved past it. a brain's own cli is the harness now: a clone is that cli, enrolled in roles, and a skill is a file it calls. nobody ran a stitched skill, and it kept the name `RoleSkill`, which a skill of today needs.

## .what may be worth a second look

- **a step typed by the threads it reads.** a route whose steps did not fit its threads did not compile
- **a trail of each thread's change, step by step.** each step told what it added to which thread, so a run could be read back
- **a fanout whose results one step joins.** many takes, each on its own copy of the threads, then one that weighs them

## .where to read it

the last commit that had it is `25ef1c4e444fb568bd756f0c96077abc69d3c256`, tag `v1.55.2`.

```sh
rhx git.repo.get files --in ehmpathy/rhachet --ref v1.55.2 --paths 'src/domain.operations/{weave,stitch,thread}/**'
rhx git.repo.get lines --in ehmpathy/rhachet --ref v1.55.2 --paths 'src/domain.objects/Stitcher.ts'
rhx git.repo.get lines --in ehmpathy/rhachet --ref v1.55.2 --paths 'src/domain.operations/weave/enweaveOneStitcher.ts'
```

## .what stayed

- the words fabric, thread, and stitch, for what a run was **seen** to do: `define.term.weave.threads.md`
- `useTemplate` and its peers, which put variables into a prompt and need no thread
- `rhx ask` and `rhx act`, which call a brain with no stitcher between
