---
disputes: mech-external-contracts/i001/blocker.3
rework: clean
revoke: two-way
confidence: 60%
verdict: null
---
# F488: a diagnostic of a vendor's credential is no probe of ours

- **the fork:** `rule.forbid.probes-for-what-should-be-tests` says a touched probe becomes a test or goes. `claude.auth.credit.probe.sh` is named `*.probe`, and a change touched it (glyphs).
  (a) make it a test, or take it out; (b) keep it, as a diagnostic of the vendor's side
- **taken:** (b). it runs `claude` on one credential in a temp HOME and says whether the api answered. it asks which credential the vendor refuses, and runs no code of ours but `rhx keyrack get` (and its own pty driver, for the interactive mode)
- **why not (a):** the rule's test is whose behavior the skill asks about. here the answer is a vendor's, about a key or a login. a test of ours cannot be red for a refused credit, and the only test of ours for a brain needs a funded key, so it is on the named flag (F479)
- reachable: yes. the probe is in `role=any/skills`
- rational: yes. it names which credential, and which mode, is refused, when a live journey is turned away
- relevant: no. the rule governs a skill that asks how our own code behaves
- baseless: no. checked the probe file (no call of our product code), the rule's table (our code, a promise of another that our code leans on, a design question, a figure), and its cue that a `*.probe` name is the strongest one
- reckless: no. a later move to a test is local, and the probe can go then
- orphaned: no. none, the test of ours for a brain is on the named flag (F479)
- **the soft spot:** the rule's table has a line for a promise of someone else that our code leans on, and it wants a test of our code on the real one. the probe is of the vendor's credit, and our code does not lean on it. the name `*.probe` is the strongest cue of the rule
- **partly repaired in one concern:** in blocker.3 of external-contracts the probe is named beside the brain-cli contract, and in nitpick.27 of journey-coverage `hooks.dispatch.bash32.probe.sh` was made a test and gone. the refuted part of each is this one probe
- **confidence:** 60%. the rule's cue is strong, and our ground is our view of its test
- **where:** `.agent/repo=.this/role=any/skills/claude.auth.credit.probe.sh`
- **verdict:** null
