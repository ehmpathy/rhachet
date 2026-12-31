---
rework: clean
revoke: two-way
---

# F378: the shape of the infra that the gate's peers in typescript use

- **the fork:** the blueprint names one `withFileLock` that "waits so long, or only tries", one `setFileDurable`, one `asJsonLineBounded`, and `getTempDir` by the new runtime dir.
- **taken:**
  - two operations, `withFileLock` and `withFileLockIfFree`, over one `genFileLock`: one that does both would take a flag, and answer in two shapes
  - `genFileDurableDraft`, a file written now and named later; `setFileDurable` is that, and named at once
  - `setProcOutOfCgroup` takes a list of processes, gives back who was `stuck`, and never throws
  - an empty `XDG_RUNTIME_DIR` reads as unset, in both languages, and then it is `/run/user/<uid>`
  - no `asJsonLineBounded`: the gate alone composes a record (F371), so no second caller is left. `getTempDir` stays as it is
- **confidence:** 94%
- **where:** `src/infra/{lock,filesystem,cgroup,host}/`, `gate/native/src/place.rs`; the blueprint's tree
- **verdict:** null
