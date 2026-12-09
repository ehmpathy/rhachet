# F29 — the i009 asks are latent, low-odds, refactors, or already settled; none names a shipped harm

**the fork:** (a) repair each i009 item in this pr · (b) repair what is cheap and broken, hold the rest on evidence.

**taken:** (b). repaired: the guided-set refusal now names a human at a terminal (r10 item 7), as inventory s1 promised; case29 asserts it.

**why, per item — behavior lane (r10):**
- **1, acceptance tier** — F22: the suite drives a mock `aws`, which `rule.forbid.acceptance.mocks` forbids at that tier. the stale-build worry does not hold: the ci integration shard runs `npm run build` before the tests (`.github/workflows/.test.yml:224`)
- **2, a tty human meets a robot's live poller; ctrl-c** — F24, F27. a joiner's wait ends when the poller ends, not at its own bound: the aws poll exits on code expiry, `isPidAlive` goes false, and the joiner reads the log, where `ExpiredTokenException` now yields the named timeout fix (case34). no wait on a dead code
- **3, wrapper capture timing** — F23: the wrapper ships as a reseed; case20 proves a piped run detaches with the code
- **4, `status: errored ✋` and the repeat line** — the row glyph is ✋, a constraint, and the `next:` line names the re-run; the dim codes ride the extant `tip:` render shared by every keyrack fault, not this behavior's output
- **5, aged bound; 6, batch repeat** — F28
- **7** — repaired, above

**why, per item — arch lane (r11):**
- **1, the dir guard by convention** — every read today passes it: `genAwsSsoLoginWatched` and `delAwsSsoLoginInflightIfEnded` call `findsertDir` before any read, and `invokeAwsSsoLogin` reads the log only after `genAwsSsoLoginWatched`. case18 clamps the attack. the harm is a future caller's, not a shipped one
- **2, the double stat** — the race as described cannot occur. the claim branch reads `writtenAt` first, then `age` (`genAwsSsoLoginWatched.ts:48–53`). a replacement between them yields a fresh age, so the branch waits and never deletes; a replacement before both yields one consistent claim
- **3, a recycled pid** — bounded by `RECORD_STALE_MS` (15m), past any code's life; linux pid space is 4M, so a recycle onto that pid within the window is rare, and the outcome is a re-run that waits out the window, never a wrong approval
- **4, batch repeat** — F28
- **5, 6, 7, decomposition and layer moves** — F25

**rework:** clean — each is a test or a pure move, with no change to the product.

**confidence 70%:** a reviewer may hold the dir guard worth a structural lock now, since it is security-adjacent.

**where:** `daoAwsSsoLoginInflight` · `invokeAwsSsoLogin/genAwsSsoLoginWatched.ts` · `vaultAdapterAwsConfig.ts` · `blackbox/cli/keyrack.vault.awsIamSso.integration.test.ts`.
