---
rework: clean
revoke: two-way
---

# F425: a box past its cores is two cpus of this one

- **the fork**: usecase 20 asks for a box loaded past its cores. a test that loads every core of a shared box starves whoever else is at work there
- **taken**: four busy loops are kept to two cpus by `taskset`, and so is each `rhx` of the test. for those skills the box has two cores and twice the work they can do. each loop ends by itself after 180 s
- **weighed**: a loop per core and more. it is truer to the incident, and it slows each other suite and each clone on the box
- **weighed**: no load at all. then the usecase's own premise is unproven
- **its limit**: disk and ram pressure are not part of it. the playtest, `5.5`, runs the real six on the whole box
- **confidence**: 84%, since a scheduler may treat a pinned load otherwise than a full box
- **where**: `blackbox/.test/infra/genCpusBusy.ts`, `cpus` of `genTestRepoOfMechs`
- **verdict**: null
