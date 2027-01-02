---
from: arch-hazards-behavior/i002/nitpick.4
repo: ehmpathy/rhachet
task: null
---
# what is owed

the writers of `hooks.dispatch.manifest` (the hook sync of `genBrainHooksAdapterViaDispatchManifest`, the rederive and repair ops, and the enroll drop) read the whole file and write it back whole, and none takes a mutex keyed on the manifest path. the settings mutex of the repo actor covers the settings file alone.

🟡 this text will be public, and what is sent cannot be taken back. it names no private fact.

where · `src/domain.operations/brains/dispatch/*` and `src/domain.operations/enroll/setActorHookDispatchManifestDerived.ts`
why not here · the race is older than this pull: the hook sync writes the manifest with no lock as well, so a lock in one writer alone would not close it; it is a change of every writer
the shape of the repair · one `withRepoMutex` on the manifest path, taken by each writer around its read and write
