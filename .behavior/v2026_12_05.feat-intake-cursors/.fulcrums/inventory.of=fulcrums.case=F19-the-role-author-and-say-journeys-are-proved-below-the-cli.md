# F19 — the role-author and `clone say` journeys are proved below the cli

- **fork.** two critipaths of the vision have no cli-level acceptance test
  - vision case 6, a role author declares a consumer: (a) add an acceptance test that runs `rhx init --hooks` on a fixture role package, or (b) keep the proof at the seams the cli would only repeat
  - vision case 4, a `clone say` never enters the intake: (a) add an acceptance test that enrolls a real clone, says into it, and stops, or (b) keep the proof at the socket and the capture
- **taken.** (b) for both
  - case 6: the declaration is read from a role file by `getAllBrainHooksOfRoleHooksOnIntake` (integration test over real role files, with every refusal snapped: duplicate slug, duplicate command, bad slug, bad timeout), written by `syncOneRoleHooksIntoOneBrainRepl` and `asHookCommandsOfRegistryRole` (unit tests with snapshots of the manifest entry), and read by the real `bin/hooks.dispatch.sh` in the dispatcher acceptance suite. an `rhx init --hooks` test would repeat the sync that the init verb already owns and tests
  - case 4: `genCloneSocketServer.onSaid.integration.test.ts` proves a delivered say reaches the ledger through a real socket, the stop integration test [case4] proves a ledger text never enters the intake, and the dispatcher acceptance [case9] proves it through the real `bin/hooks.dispatch.sh` (a said text in the ledger and the transcript is never handed over, a human turn is). a real enrolled clone needs a live brain cli, which the cost rules keep out of the default suite
- **rework.** clean. each test is additive, and none changes a contract
- **confidence.** 65%, since the reviewer's rule asks for a contract-level test of every critipath
- **where.** `getAllBrainHooksOfRoleHooksOnIntake.integration.test.ts`, `genCloneSocketServer.onSaid.integration.test.ts`, `setCloneExchangeIntakeStop.integration.test.ts` [case4]
- **verdict.** open
