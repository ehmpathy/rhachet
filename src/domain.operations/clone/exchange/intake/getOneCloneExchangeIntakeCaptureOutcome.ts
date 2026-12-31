import { asCloneExchangeIntakeFaultCause } from './asCloneExchangeIntakeFaultCause';
import { setCloneExchangeIntakeCapture } from './setCloneExchangeIntakeCapture';

/**
 * .what = one capture, with its fault as data
 * .why = a capture fault (a full disk, an unreadable transcript) is the capture's own outcome: the
 *   consumers still run on the records already kept, and the next stop retries the capture
 */
export const getOneCloneExchangeIntakeCaptureOutcome = (input: {
  cloneDir: string;
}): {
  captured: ReturnType<typeof setCloneExchangeIntakeCapture>;
  cause: string | null;
} => {
  try {
    return {
      captured: setCloneExchangeIntakeCapture({ cloneDir: input.cloneDir }),
      cause: null,
    };
  } catch (error) {
    const cause = asCloneExchangeIntakeFaultCause({ error });
    if (cause === null) throw error;
    return {
      captured: { kept: 0, isMore: true, reseeded: [] },
      cause,
    };
  }
};
