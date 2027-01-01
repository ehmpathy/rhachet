---
rework: clean
revoke: two-way
---
# F003 — ci keeps `dist/` read-only in the integration shards

**fork.** clamp the invariant (no suite writes the `dist/` it reads) in ci with `chmod -R a-w dist`, or with a unit test that greps suites for build calls.

**taken.** the chmod. it catches every writer, direct or indirect, by the kernel; a grep found none by name, which is how this writer hid.

**rework, clean.** one workflow step.

**revoke, two-way.** ci only.

**confidence 85%, why low.** unmeasured whether some legit test writes under `dist/` (e.g. a fixture link). the first ci run answers it.

**where.** `.github/workflows/.test.yml`, job `test-shards-integration`, after `prepare:rhachet`. whether the acceptance shards take the same clamp is for execution: `test:acceptance` builds first by design, then reads.
