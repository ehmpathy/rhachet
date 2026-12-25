import { now } from 'iso-time';

import { CloneBrainPin } from '@src/domain.objects/CloneBrainPin';
import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';

import {
  asCloneBrainPinOutcome,
  type CloneBrainSetPinOutcome,
} from './asCloneBrainPinOutcome';
import { asCloneBrainPinRefusal } from './asCloneBrainPinRefusal';
import { getOneCloneBrainPin } from './getOneCloneBrainPin';
import { isCloneBrainPinOutcomeWritten } from './isCloneBrainPinOutcomeWritten';
import { isCloneBrainSetRefusedByPin } from './isCloneBrainSetRefusedByPin';
import { isCloneSayFailureUndelivered } from './isCloneSayFailureUndelivered';
import { setCloneBrainPin } from './setCloneBrainPin';
import { setCloneBrainPinRestoredOrReport } from './setCloneBrainPinRestoredOrReport';
import type { CloneBrainPinGate } from './withCloneBrainPinGate';
import { withCloneBrainPinLock } from './withCloneBrainPinLock';

/**
 * .what = set a clone's brain choice via a brain swap say, and move its pin per `--pin`
 * .why = the pin transitions, the refusal, and the restore on a failed say are domain
 *   rules; the cli only resolves the clone and renders the result
 *
 * .note = the whole read, gate, write, say, and restore run under the clone's pin lock,
 *   so two sets, or a set and an unpin, take turns and never act on a stale pin
 * .note = the pin is written BEFORE the say, so no swap slips in while the say runs. if
 *   the say fails with a proven non-delivery (`withheld`), the prior pin is restored (unless
 *   a newer writer moved it). any other failure may have landed (a `buffered` or `absent`
 *   verdict, a wedge), so the new pin stays: a seat pinned to a choice it may not run is
 *   still protected, while an unpinned one is open to the next swap. either way the say's
 *   own error surfaces; a restore fault is reported, never thrown over it
 * .note = the say and the fault report are injected, so this rule stays free of the socket
 *   pipe and of stderr. this rule hands the say its pin gate, `owner-moves-pin`: the one
 *   that rules on the pin, under its lock, is the one that mints the pass. a say that took
 *   `refuse-swap` here would wait on the lock this rule owns (it is not reentrant)
 */
export const setCloneBrainChoice = <TSaid>(
  input: {
    clone: CloneOndisk;
    choice: string;
    pinFlag: boolean;
    pinBy: string;
  },
  context: {
    sayToClone: (input: {
      message: string;
      pinGate: Extract<CloneBrainPinGate, 'owner-moves-pin'>;
    }) => Promise<TSaid>;
    onRestoreFault: (input: { error: Error }) => void;
  },
): Promise<{
  said: TSaid;
  pinOutcome: CloneBrainSetPinOutcome;
  pinNow: CloneBrainPin | null;
}> =>
  withCloneBrainPinLock({ clone: input.clone }, async () => {
    const message = `/model ${input.choice}`;

    // a set without --pin is a swap like any other, so a pin refuses it
    const pinStand = {
      pinFlag: input.pinFlag,
      pinPrior: getOneCloneBrainPin({ clone: input.clone }),
    };
    if (isCloneBrainSetRefusedByPin(pinStand))
      throw asCloneBrainPinRefusal({
        clone: input.clone,
        pin: pinStand.pinPrior,
        message,
        via: { verb: 'set', choice: input.choice },
      });
    const pinPrior = pinStand.pinPrior;

    // write the pin before the say, so a swap that lands mid-say meets it
    const pinOutcome = asCloneBrainPinOutcome({
      pinFlag: input.pinFlag,
      pinPrior,
      choice: input.choice,
    });
    const pinWritten = isCloneBrainPinOutcomeWritten({ pinOutcome })
      ? new CloneBrainPin({
          choice: input.choice,
          since: now(),
          by: input.pinBy,
        })
      : null;
    if (pinWritten !== null)
      setCloneBrainPin({ clone: input.clone, pin: pinWritten });

    // send the swap; on failure, rethrow the say's error. only a proven non-delivery
    // restores the prior pin: any other failure may have landed, so the new pin stays
    const said = await context
      .sayToClone({ message, pinGate: 'owner-moves-pin' })
      .catch((error: unknown) => {
        if (pinWritten !== null && isCloneSayFailureUndelivered({ error }))
          setCloneBrainPinRestoredOrReport(
            { clone: input.clone, pinPrior, pinWritten },
            { onRestoreFault: context.onRestoreFault },
          );
        throw error;
      });

    return { said, pinOutcome, pinNow: pinWritten ?? pinPrior };
  });
