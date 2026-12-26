# F07: check:after reads the bytecode files only

- **the fork**: (a) `check:after` tests for each `.js.jsc` · (b) it also tests for each `.js`
- **taken**: (a)
- **why**: one `bun build --bytecode` call writes the `.js` and its `.jsc` together, and the `.jsc` is the later, larger output; a build that wrote the `.jsc` wrote the `.js`. a lost `.js` after the build is a pack defect, and `publish.files.acceptance.test.ts` now asserts both files ship for each bundle. a `.js` check in `check:after` would guard a condition the build cannot reach
- **rework**: clean — one more `[ -f ]` per bundle and a snapshot refresh
- **confidence**: 85% — a partial write on a full disk could leave a `.js` with no `.jsc`, which (a) already catches
- **where**: `package.json` `build:compile:bun:check:after`
- **verdict**: —
