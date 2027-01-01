---
from: self
repo: ehmpathy/rhachet
task: dropped. ruled by the wisher: the temp dirs only decide whether a build runs; the cure is the writer, so no test moves and `genTestTempDir` stays (F008)
hazardous: no
pointless: no
bothersome: no
---
# about 55 test files write a temp dir under `src/`

where: test files under `src/` that call `genTestTempDir({ base: __dirname, … })`, or build a path from `__dirname` + `./.temp/…`.
