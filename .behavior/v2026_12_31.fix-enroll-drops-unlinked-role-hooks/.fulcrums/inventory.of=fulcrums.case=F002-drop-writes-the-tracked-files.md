---
rework: clean
revoke: two-way
---
# F002 · the drop writes the tracked repo actor files

- the fork: drop the stale entries from the files on disk (the repo actor's `settings.of.repo.json` and `hooks.dispatch.manifest`), or only from what the clone is handed
- taken: from the files. the wish says "drops, from the repo actor's settings file and from its manifest". the enroll already rewrites the settings file whole on each run, so the drop rides that write, and the next `git status` shows the true state
- rework: clean — one function's output
- revoke: two-way — the file is derived; `rhx init --hooks` rewrites it
- confidence: 90%. low because a human may not expect an enroll to change a tracked file
- where: `genBrainCliConfigArtifact.ts` `asSettingsNarrowedForActor`, `setActorHookDispatchManifestDerived.ts`
- verdict: null
