import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';
import { asCloneAddressHuman } from '@src/domain.operations/clone/asCloneAddressHuman';
import {
  type CloneBrainPinGate,
  withCloneBrainPinGate,
} from '@src/domain.operations/clone/brain/withCloneBrainPinGate';
import { CLONE_SUBMIT_VERIFY_TIMEOUT_MS } from '@src/domain.operations/clone/constants';
import { holdFirstSayForBootCacheOrUnheld } from '@src/domain.operations/clone/fleet/holdFirstSayForBootCacheOrUnheld';
import { genCloneHistoryRelink } from '@src/domain.operations/clone/genCloneHistoryRelink';
import { getCloneSubmittedCount } from '@src/domain.operations/clone/getCloneSubmittedCount';
import { getOneCloneTraceSinkToLog } from '@src/domain.operations/clone/getOneCloneTraceSinkToLog';
import { isBrainCliClientCommand } from '@src/domain.operations/clone/isBrainCliClientCommand';
import { isCloneSayToSelf } from '@src/domain.operations/clone/isCloneSayToSelf';
import {
  asCloneSayRecord,
  type CloneSayRecord,
} from '@src/domain.operations/clone/socket/asCloneSayRecord';
import { asCloneSayRefusalObservation } from '@src/domain.operations/clone/socket/asCloneSayRefusalObservation';
import { computeCloneSayBaseline } from '@src/domain.operations/clone/socket/computeCloneSayBaseline';
import type { CloneSayAwaitTarget } from '@src/domain.operations/clone/socket/computeCloneSayPollStep';
import {
  type CloneSayReport,
  computeCloneSayReport,
} from '@src/domain.operations/clone/socket/computeCloneSayReport';
import { computeCloneSayVerdict } from '@src/domain.operations/clone/socket/computeCloneSayVerdict';
import { getCloneInputStateOrBlind } from '@src/domain.operations/clone/socket/getCloneInputStateOrBlind';
import { getCloneSayObservation } from '@src/domain.operations/clone/socket/getCloneSayObservation';
import { throwCloneSayFailure } from '@src/domain.operations/clone/socket/throwCloneSayFailure';
import { writeCloneSayDebugLog } from '@src/domain.operations/clone/socket/writeCloneSayDebugLog';

import { asCloneSayReachFault } from './asCloneSayReachFault';
import { sayCloneOrCaptureFault } from './sayCloneOrCaptureFault';

/**
 * .what = the dispatch instant, as a Date and as its iso stamp
 * .why = both capture paths read one instant, so a fault and a verdict for one dispatch
 *   cannot disagree about when it went out
 */
const asDispatchInstant = (input: {
  atMs: number;
}): { dispatchedAt: Date; dispatchedAtStamp: string } => {
  const dispatchedAt = new Date(input.atMs);
  return { dispatchedAt, dispatchedAtStamp: dispatchedAt.toISOString() };
};

/**
 * .what = whether a self-say asked to await `release`, which it can never reach
 * .why = names the one case that owes the caller a notice of the clamp to `enqueue`
 */
const isSelfSayReleaseAsked = (input: {
  toSelf: boolean;
  targetAsked: CloneSayAwaitTarget;
}): boolean => input.toSelf && input.targetAsked === 'release';

/**
 * .what = whether this say owes a debug capture: always on a failure, on success only under `--debug`
 * .why = names the capture decision, so the write below reads as one question
 */
const isCloneSayDebugCaptureOwed = (input: {
  channel: CloneSayReport['channel'];
  debug: boolean;
}): boolean => input.channel === 'failure' || input.debug;

/**
 * .what = the say pipe past its pin gate: baseline, dispatch, observe, verdict
 * .why = `execCloneSay` is the one way in, so no caller reaches this without a pin gate
 */
const execCloneSayUngated = async (input: {
  repoPath: string;
  clone: CloneOndisk;
  socketPath: string;
  message: string;
  force: boolean;
  targetAsked: CloneSayAwaitTarget;
  debug: boolean;
  callerSerial: string | null;
  logWaitLine: (line: string) => void;
}): Promise<{
  report: Extract<CloneSayReport, { channel: 'success' }>;
  record: CloneSayRecord;
}> => {
  const { repoPath, clone: cloneFound, socketPath, message, force } = input;

  // a self-say DISPATCHES like any other, and clamps its await target to
  // `enqueue` — the one knob a self-say cannot reach. `released` needs an empty
  // queue, and the caller's own queue cannot drain until this very say returns
  // (the `clone say` process IS a tool call the brain is mid-way through), so
  // `--await release` would poll the whole bound for an impossible drain
  //
  // 🔴 .note = this once REFUSED the verb outright, on two mechanisms called
  //   `nature` and both refuted by this wish's own later measurements — the full
  //   record is in isCloneSayToSelf's docblock. a self-say is how a clone nudges
  //   itself (a loop) and how it sends itself a client-level slash command, so
  //   the refusal closed a key capability with no wisher call
  const toSelf = isCloneSayToSelf({
    targetSerial: cloneFound.serial,
    callerSerial: input.callerSerial,
  });
  const target = toSelf ? 'enqueue' : input.targetAsked;
  if (isSelfSayReleaseAsked({ toSelf, targetAsked: input.targetAsked }))
    console.error(
      'ℹ a self-say awaits `enqueue`, never `release` — your own queue cannot drain while this say runs',
    );

  // baseline BEFORE dispatch — every verdict field is a RISE, a post read
  // compared against this pre-dispatch baseline, never a presence (a daemon
  // repeats one text, so a prior tick's echo must not read as this dispatch).
  // relink the transcript, read the pure count, then probe the screen once
  genCloneHistoryRelink({ repoPath, clone: cloneFound });

  // a cold fleet writes the boot once: a clone's first say waits, bounded, while
  //   another clone of the same boot has a first request in flight. the wait sits
  //   before the baseline, so the baseline reads the screen the dispatch will meet.
  //   a gate fault prints its cause and lets the say go unheld. the caller picks
  //   where the wait lines go (`asCloneSayWaitLineSink`), since only it knows the
  //   output mode. a client command (`/model …`) sends no request, so it neither
  //   claims nor waits
  if (!isBrainCliClientCommand({ message }))
    await holdFirstSayForBootCacheOrUnheld(
      { repoPath, clone: cloneFound },
      { log: { error: input.logWaitLine } },
    );

  const baselineTranscriptCount = getCloneSubmittedCount({
    clone: cloneFound,
    message,
  });
  // ⚠️ the baseline probe never throws: a transient probe fault (a socket hiccup,
  //   a reply timeout) must NOT crash a say before it even dispatches — that is the
  //   false-failure-on-a-landed-message class this wish exists to kill, one edge
  //   earlier than the observe loop. getCloneInputStateOrBlind degrades a fault to a
  //   probe-blind baseline, which computeCloneSayBaseline collapses to an UNMEASURED
  //   baseline (null counts, never zero: a rise cannot be asserted against it, so a
  //   prior tick's echo cannot mint a false `enqueued` — r006-i010-b1). a probe-blind
  //   dispatch verifies by transcript regardless (case=4)
  //
  // `debug: true` attaches the raw grid to this reply. it costs one screen's
  // grid lines over a local socket, and it buys the BEFORE half of the failure log —
  // without it a reader sees the post-dispatch screen with no prior screen to
  // diff it against, which is half the instrument
  // the degrade trace goes to the durable log alone — stderr is this verb's machine
  // channel, and a probe fault is not a verdict (the observe loop does the same)
  const baselineProbe = await getCloneInputStateOrBlind({
    socketPath,
    message,
    debug: true,
    traceFault: getOneCloneTraceSinkToLog({ repoPath }),
  });
  const baseline = computeCloneSayBaseline({
    transcriptCount: baselineTranscriptCount,
    probe: baselineProbe,
  });

  // dispatch: bulk-write the whole message in one pty write, then submit it
  // with a separate `\r`. `force` overrides a dirty box at the server's dequeue
  // pre-check. a `withheld` refusal RESOLVES (a verdict), a reach fault throws
  const dispatchedAtMs = Date.now();
  const { dispatchedAt, dispatchedAtStamp } = asDispatchInstant({
    atMs: dispatchedAtMs,
  });
  // 🔴 a reach fault skips every verdict below, so it is captured at the dispatch —
  //   measured 2026-09-18, where a joker run wedged twice at exactly 30000ms while both
  //   messages LANDED and wrote no diagnostic at all. the writer never throws
  const dispatch = await sayCloneOrCaptureFault(
    { socketPath, message, force },
    {
      captureFault: ({ error }) =>
        writeCloneSayDebugLog({
          repoPath,
          at: dispatchedAt,
          capture: {
            at: dispatchedAtStamp,
            address: asCloneAddressHuman(cloneFound),
            serial: cloneFound.serial,
            slug: cloneFound.slug,
            message,
            force,
            target,
            timeoutMs: CLONE_SUBMIT_VERIFY_TIMEOUT_MS,
            baseline,
            baselineReply: baselineProbe,
            fault: asCloneSayReachFault({
              error,
              sinceDispatchMs: Date.now() - dispatchedAtMs,
            }),
          },
        }),
    },
  );

  // observe where the message sits — a withheld refusal skips the observe (its
  // screen is null in the verdict); a delivered dispatch polls the transcript
  // (released) and the screen (enqueued / buffered) until the target or the bound.
  // the observe also hands back its raw per-cycle TRAIL, which only the failure
  // debug log reads — a refusal never polls, so its trail is empty
  const observed = dispatch.delivered
    ? await getCloneSayObservation({
        repoPath,
        clone: cloneFound,
        socketPath,
        message,
        baseline,
        target,
        timeoutMs: CLONE_SUBMIT_VERIFY_TIMEOUT_MS,
        dispatchedAtMs,
      })
    : {
        observation: asCloneSayRefusalObservation({
          refusal: dispatch.refusal,
        }),
        trail: [],
      };
  const observation = observed.observation;

  // decide the ONE verdict, then its rendered report (success line or failure)
  const outcome = computeCloneSayVerdict(observation);
  const addressShown = asCloneAddressHuman(cloneFound);
  // the message rides in so the `enqueued` advisory can tell a PROMPT (genuinely held
  // behind the active turn) from a `/…` CLIENT command (consumed at submit, never queued)
  const report = computeCloneSayReport({
    outcome,
    addressShown,
    message,
  });

  // the machine channel — additive: `delivered` keeps its extant sense (bytes
  // handed to the pty) beside the verdict a retry policy reads, its reason slug,
  // and the probe strength. shared by BOTH channels (stdout record / error metadata)
  const record = asCloneSayRecord({ outcome, clone: cloneFound });

  // the diagnostic stream: append the whole decision record — the baseline, every
  // cycle's raw read, the decided outcome, and the exact grid lines the classifier
  // saw — to a gitignored day log. a verdict is one word about many inputs, and
  // without them two rival causes of the same residual cannot be parted from the
  // CLI at all (measured 2026-09-16, F15). the write never throws and touches
  // neither stdout nor stderr, so no snapshot and no machine-channel consumer moves
  //
  // .note = 🔴 it captures on a FAILURE always, and on a SUCCESS only under
  //   `--debug`. the success half is not symmetry for its own sake: a cure to the
  //   screen read is PROVEN by a success against the exact screen that used to
  //   refuse, and a failure-only capture leaves that success with no evidence at
  //   all. measured 2026-09-18 — the cursor-cell cure landed and could not be shown
  //   to work on a live peer, because every post-cure say returned `released` and
  //   captured naught. it stays OPT-IN on the happy path so a daemon's steady
  //   traffic grows no log nobody reads (the default is byte-for-byte unchanged)
  const captured = isCloneSayDebugCaptureOwed({
    channel: report.channel,
    debug: input.debug,
  })
    ? writeCloneSayDebugLog({
        repoPath,
        at: dispatchedAt,
        capture: {
          at: dispatchedAtStamp,
          address: addressShown,
          serial: cloneFound.serial,
          slug: cloneFound.slug,
          message,
          force,
          target,
          timeoutMs: CLONE_SUBMIT_VERIFY_TIMEOUT_MS,
          baseline,
          baselineReply: baselineProbe,
          observation,
          outcome,
          trail: observed.trail,
        },
      })
    : null;

  // failure verdicts land on stderr with the class that sets the exit code —
  // the trio rides the thrown error's metadata, which asCliErrorJson projects
  // verbatim, so a `--output json` consumer reads verdict / reason / probe there
  if (report.channel === 'failure')
    return throwCloneSayFailure({
      report,
      record,
      debugLogPath: captured,
    });

  // a `--debug` capture on a SUCCESS must name where it landed — a silent write is a
  // diagnostic nobody can find (rule.require.status-feedback). it goes to STDERR so
  // the success line stays byte-for-byte what it was (V13) and a `--output json`
  // consumer's stdout parses unchanged. a failure carries the path in its metadata
  if (captured !== null)
    console.error(`ℹ clone say capture appended → ${captured}`);

  return { report, record };
};

/**
 * .what = dispatch one message into a LIVE clone, observe where it lands, and return the
 *   success report + record — or throw the failure verdict
 * .why = `clone say` and `clone brain set` send through the same pipe: one pin gate, one
 *   baseline, one dispatch, one observe, one verdict. a second copy of the pipe would drift
 *   on the very edges (self-say clamp, boot-cache wait, debug capture) that took the most
 *   rounds to get right
 *
 * .note = `pinGate` is required: every caller names how its dispatch meets the target's
 *   brain pin, so a new caller cannot swap a pinned brain by omission
 * .note = the caller resolves the clone and its live socket first, and prints the report
 *   itself, so each verb keeps its own stdout
 * .note = a failure verdict throws via throwCloneSayFailure, with its own class and exit code
 */
export const execCloneSay = (
  input: Parameters<typeof execCloneSayUngated>[0] & {
    pinGate: CloneBrainPinGate;
  },
): ReturnType<typeof execCloneSayUngated> =>
  withCloneBrainPinGate(
    { clone: input.clone, message: input.message, pinGate: input.pinGate },
    () => execCloneSayUngated(input),
  );
