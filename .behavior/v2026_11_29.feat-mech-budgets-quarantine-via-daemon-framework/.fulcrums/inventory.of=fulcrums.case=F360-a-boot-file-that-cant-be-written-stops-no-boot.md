---
rework: clean
revoke: two-way
---

# F360 — a boot file that can't be written stops no boot

- **the fork:** main's #846 and #770 added two ways an enroll can still stop, found when the blueprint's claims were read again. a clone's boot drift that can't be written exits 1. a clone's own copy of its boot that can't be written leaves no brain
- **taken:** both join the blueprint's table of enrollment repairs, built in phase 9
  - the drift can't be written: named on stderr, exit 0
  - the clone's copy can't be written: named, and the brain boots on its actor's boot; its drift then reads `unrecorded`
- **why:** no fault ever blocks an enrollment (`[i020]`). both files are a record of what was booted, and a record is worth less than the boot
- **what it costs:** a clone on its actor's boot sees that file change beneath it, where its own copy would not. the line says so
- **confidence:** 94%
- **where:** blueprint, the enrollment repairs
- **verdict:** null
