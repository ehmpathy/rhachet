---
disputes: ergo-snapshot-visual-blemishes/i001/nitpick.1
rework: clean
revoke: two-way
confidence: 60%
verdict: null
---
# F489: an allcaps constant file has peers on main

- **the fork:** `rule.forbid.shouts` bars capital acronyms, and its note on filepaths says the same of filenames. this change adds allcaps constant files: `MECH_CACHE_DIR.ts`, `MECH_RECORD_SIZES.ts`, `MECH_BUILTIN_LIMITS.ts`, `MECH_SOCKS_DIR.ts`, `MECH_GATE_FLAGS.ts`.
  (a) rename each to PascalCase; (b) keep the name of the export as the name of the file, as main does for a constant
- **taken:** (b). main has four such files: `blackbox/.test/infra/RUN_PERF_TEST.ts`, `src/domain.operations/boot/BOOT_DRIFT_CARRY_LINES_MAX.ts`, `src/domain.operations/clone/BOOT_DRIFT_NUDGE_LINES.ts`, `src/domain.operations/clone/CLONE_BOOT_REBOOT_LINE.ts`. so the reviewer's claim that every other file is PascalCase is false
- **why not (a):** a rename of five files and each import, for a shape the repo already has, and a split of the repo into two ways to name a constant file
- reachable: yes. the five files are in the tree
- rational: no. the convention is the repo's own
- relevant: no. the rule is about acronyms and tone in words, and the file of a constant is named as its export is
- baseless: no. checked `git ls-tree` of main for the four files (all present), the tree for the five new ones (and three more of the same shape: `MECH_KEEPER_ENGINES.ts`, `MECH_NOTICE_KINDS.ts`, `MECH_KEY_FIGURES.ts`), and the text of the rule
- reckless: no. a rename later is a move and an import fix, with no snapshot
- orphaned: no. none, since its peers on main keep the same shape
- **the soft spot:** the rule's example of a bad name is an allcaps constant (`API_URL`), and its filepath note names no constant. main's four files are peers of the shape, and the rule is stricter than the repo's practice
- **confidence:** 60%. the fact is sure, and the rule may still win
- **where:** `src/domain.objects/mech/MECH_*.ts`, `src/domain.operations/mech/**/MECH_*.ts`
- **verdict:** null
