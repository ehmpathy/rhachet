---
from: self
repo: ehmpathy/rhachet
task: null
hazardous: no
pointless: no
bothersome: no
---
# about 55 test files write a temp dir under `src/`

🟡 this text will be public, and what is sent cannot be taken back. never a private fact.

where: test files under `src/` that call `genTestTempDir({ base: __dirname, … })` (14 files, e.g. `setIncrementalRoles.integration`, `execNpmInstallLocal.integration`, `getLocalRefDependencies`), or build a path from `__dirname` + `./.temp/…` (about 40 more, e.g. `invokeRolesBoot.integration`, `getAllFilesFromDir.integration`, `daoKeyrackRepoManifest/index.integration`).

why not here: with #986's `.temp/` skip in `build:ifstale`, none can trigger a rebuild, so the move is hygiene, not a cure of #980. this pull moves only the two link tests it was handed. the move of the rest touches ~55 files no part of this pull reaches.

- hazardous: no. the rebuild it could trigger is skipped by #986, and the read-only `dist/` of part b catches any build that still runs
- pointless: no. ~55 files; a one-line note here is far less work than the move
- bothersome: no. none of these files were made by this pull

shape of the repair: cure at the helper. `genTestTempDir` roots its dir under `genTempDir` from `test-fns` (off `src/`), so its 14 callers move at once; then each `__dirname + '/.temp'` site moves to `genTempDir`. a test under `src/.test/` asserts no file under `src/` matches `**/.temp/**` after the suite.
