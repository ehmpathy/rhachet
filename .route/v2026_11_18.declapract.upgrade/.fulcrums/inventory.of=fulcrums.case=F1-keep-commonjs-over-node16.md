# F1 — keep tsconfig commonjs over the template's node16

## .the fork
- **commonjs**: revert `module`/`moduleResolution` to `commonjs`/`node`. the build passes. `exec` re-imposes node16 on every re-run
- **node16**: take the template. migrate 31 tsc errors, and accept that each lazy `import()` in `dist/` becomes a real `import()`

## .taken, why
commonjs. the repo's lazy-load design (`rule.forbid.eager-esm-imports-in-prod`, `rule.require.thinnest-import-path`) relies on the in-function `require()` emit. node16 breaks downstream CJS jest consumers (`ERR_VM_DYNAMIC_IMPORT_CALLBACK_MISSING`). a mechanic+architect peer clone concurred.

## .rework, why clean
two lines in `tsconfig.json`; no caller depends on them yet.

## .confidence, why not higher
90%. the downstream-jest harm is reasoned from node and jest semantics plus the #468 history, not measured on this branch.

## .where
`tsconfig.json`

## .verdict
ruled by the human, 2026-11-18: (a). keep commonjs and accept the `exec` rerun drift until upstream adds an opt-out. (b) is rejected: a pin below 0.50 stays on a 0.49.x that the sprout gate calls stale. see seed S1.
