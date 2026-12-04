# F23 — the wrapper that captures the login prompt (vision case=8) ships as a reseed, not here

**the fork:** (a) teach `git.repo.test` (another repo's skill) to pass the login prompt through in this pr · (b) leave it to the reseed dream.

**taken:** (b).

**why:**
- the wrapper lives in another repo; a tree adopts only what is scoped to itself
- the vision grades case=8 as polish: the prompt reaches the human through keyrack's own stdout already
- no shipped harm is nameable: a robot under the wrapper still gets exit 2 and the re-run

**rework:** clean — the reseed lands in its own repo with no change here.

**confidence 80%:** a reviewer may want the wrapper journey proven end to end.

**where:** the reseed dream for `git.repo.test`.
