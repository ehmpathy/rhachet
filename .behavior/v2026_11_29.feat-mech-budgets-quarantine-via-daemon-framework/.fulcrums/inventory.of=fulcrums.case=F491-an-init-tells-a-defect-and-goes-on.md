---
disputes: ergo-contract-snapshots/i001/blocker.10
rework: clean
revoke: two-way
confidence: 75%
verdict: null
---
# F491: an init tells a defect, and goes on

- **the fork:** `execInitStep` wraps each step of an init with one wide catch, so a step that breaks is told and the next step runs, exit 0. a reviewer says this swallows two things: a brain-cli below the version floor (no boot is written), and a code defect (`TypeError`).
  (a) init refuses, exit 2, for a cli below the floor, and lets a defect out; (b) init goes on, tells the fault whole, and the next stop tells it again
- **taken:** (b). an init for a cli below the floor goes on, exit 0, prints the floor fault whole, and writes no boot for that brain. a defect is told whole on stderr, with its cause and its trace (the `💥 MalfunctionError` branch), and at the next stop by `setMechInitNotice` (the `init-failed` notice). `rhx enroll` still refuses a cli below the floor, before any write
- **why not (a):** an init is what a `prepare` runs at each install, and `rule.forbid.blocks-on-enrollment` with `[i020]` bar a block of `rhx init`. an exit 2 fails the install of the clone that could have reported the fault
- **a repair taken back:** a first repair made init refuse again (by `assertRepoBrainDirReaderFloor`). that was undone, since a hard rule of the repo is that `rhx init` is never blocked. that function is gone from `src`
- reachable: yes. `rhx init` on a box whose `claude` is below the floor, or a step that throws a defect
- rational: no. an init that fails for a fault of the host, or of our code, blocks the one install whose clone could tell of it
- relevant: no. the reviewer's worry is a silent half-success. the fault is not silent: stderr says it, and the next stop says it
- baseless: no. checked `execInitStep.ts` (the catch, and the comment on why it is wide), `invokeInit.ts` (the note at the boots step), `invokeInit.integration.test.ts` [case2][t5] (no exit, the words `below the floor`, no `boot.md`, one `init-failed` notice), `invokeEnroll.ts` line 616 (the floor is asserted ahead of any write), and `rule.forbid.blocks-on-enrollment`
- reckless: no. to make init refuse again is one probe ahead of the boots step, and no other step moves
- orphaned: no. none, the fault is told in two places, and an enroll still refuses
- **one contrast:** the allowlists of the peer collectors guard a fault that is a value. this catch has one word, told and gone on
- **confidence:** 75%. the rule is plain. low, since the floor is a fault of the host, and the rule's text names a role, a mod, and a `mech.yml`
- **where:** `src/domain.operations/init/execInitStep.ts`, `src/contract/cli/invokeInit.ts`, `src/contract/cli/invokeInit.integration.test.ts`, `src/domain.operations/mech/sync/setMechInitNotice.ts`
- **verdict:** null
