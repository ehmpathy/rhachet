import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import {
  asCloneSayHeadSnapshotSafe,
  enrollRealClaudeAndWaitReach,
  expectCloneSaySuccessTree,
  getRealClaudeOrThrow,
  sayAndPollForMarker,
  setRealClaudeFirstRunAccepted,
  setupEnrollFixture,
} from '@/blackbox/.test/infra/enrollCloneHarness';
import { describeBrainLiveOnDemand } from '@src/.test/infra/describeBrainLiveOnDemand';

/**
 * .what = the real-brain tier of the socket proof — the reach round-trip (enroll →
 *   say → get) against a REAL claude, not the hermetic stub. the stub proves the
 *   MECHANISM (bytes on the wire, transcript on disk); a real claude proves the
 *   INTEGRATION (a live brain-cli boots under our pty, receives our dispatch as if
 *   typed, submits it, and its own reply reads back through `get`).
 * .why =
 *   - `rule.forbid.acceptance.mocks` + the wish's paramount priority: the socket is
 *     not "delivered" until it is proven against a real brain, never only a stub
 *   - it is COSTLY (a real token spend + LLM boot latency + nondeterministic replies), so
 *     it runs only on the named flag `BRAIN_LIVE_SCOPE=all`
 *     (`rule.require.live-brain-tests-run-on-a-named-flag`); off it, the suite is skipped
 *     by name with a todo row that names the flag. when run, an absent brain/credential
 *     still fails LOUD — a ConstraintError (exit 2) that names the fix — never a skip
 *   - the gate + trust pre-accept + enroll + say/poll are all shared harness fixtures,
 *     per `rule.require.shared-test-fixtures` (one home for the real-tier setup, reused
 *     by this bare-enroll reach and the multi-turn joker conversation)
 */

// a real-brain tier needs a wall-clock far above the default: a cold claude boot plus real
// LLM latency runs minutes on a 2-vCPU ci runner (it fits under the default on a dev box,
// which is exactly how a too-tight bound hides until ci). the same 5-minute bound its two
// peer real-brain clamps (clone.joker, clone.saybulk-probe) carry
jest.setTimeout(300000);

// the real-claude reply contract — a stable sentinel the prompt asks claude to echo
// verbatim, so `get` can match it deterministically despite LLM nondeterminism
const REACH_SENTINEL = 'RHACHET-REACH-OK';

describeBrainLiveOnDemand('rhx clone reach vs a REAL claude (real acceptance)', () => {
  given('[case1] a real, authenticated claude on PATH', () => {
    const scene = useBeforeAll(async () => {
      // the loud gate — throws a ConstraintError (exit 2) when the real brain or its
      // credentials are absent; this tier proves the integration or fails, never skips
      const { binDir } = getRealClaudeOrThrow();

      const dir = genTempDir({ slug: 'clone-real' });
      setupEnrollFixture({ dir });

      // pre-accept claude's one-time first-run gates — the per-project trust prompt
      // AND (on a fresh ci host) the account-level setup screen. either one wedges a
      // pty enroll that has no keyboard behind it
      setRealClaudeFirstRunAccepted({ dir });

      // put the REAL claude first on PATH (its own binDir), and DO NOT override
      // CLAUDE_CONFIG_DIR — the real brain must find its real ~/.claude credentials
      const env = { PATH: `${binDir}:${process.env.PATH ?? ''}` };

      // enroll the real claude through the outer pty (so the socket stands up); the
      // deterministic json handoff carries the clone's serial we address
      const enrolled = await enrollRealClaudeAndWaitReach({ dir, env });

      return { dir, env, ...enrolled };
    });
    afterAll(async () => {
      await scene.bg.kill();
    });

    when('[t0] a real prompt is dispatched, then observed', () => {
      const roundtrip = useBeforeAll(async () => {
        // a unique nonce per run, so a stale transcript can never satisfy the match
        const nonce = `${Date.now().toString(36)}-${Math.random()
          .toString(36)
          .slice(2, 8)}`;
        const wanted = `${REACH_SENTINEL} ${nonce}`;

        // dispatch a prompt that asks the real brain to echo the sentinel verbatim,
        // then poll `get` until the real reply lands
        return sayAndPollForMarker({
          address: scene.address,
          what: `Reply with exactly this text and no other words: ${wanted}`,
          marker: wanted,
          dir: scene.dir,
          env: scene.env,
          getScreen: () => scene.bg.getOutput(),
        });
      });

      then('the say command is accepted (exit 0)', () => {
        expect(roundtrip.said.status).toEqual(0);
      });

      then('the real brain`s reply carries the sentinel + nonce', () => {
        expect(roundtrip.landed).toBe(true);
      });

      then(
        'the say tree names a SUCCESS verdict, addressed to this clone',
        () => {
          // ⚠️ a FULL-stdout snapshot was tried here and is wrong: the verdict READS brain
          // state, so a dispatch that races the brain's own turn renders `enqueued for` where
          // an idle one renders `said to` — both exit 0, both correct, and the two differ in
          // LINE COUNT. ⇒ the shapes are locked deterministically at the unit grain
          // (computeCloneSayReport.test.ts); this asserts the live branch-invariant properties
          expectCloneSaySuccessTree({
            stdout: roundtrip.said.stdout,
            serial: scene.serial,
          });
        },
      );

      then('the LIVE say head renders as snapped (masked vibecheck)', () => {
        // the complement to the assertion above: a human who reviews this PR sees the shape
        // a live pty + socket + subprocess actually put on stdout. the masker's own guard is
        // what FAILS on a broken envelope; this diff is what shows a reviewer WHAT changed
        expect(
          asCloneSayHeadSnapshotSafe({ stdout: roundtrip.said.stdout }),
        ).toMatchSnapshot();
      });
    });
  });
});
