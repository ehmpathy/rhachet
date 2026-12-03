import { addDuration, type IsoTimeStamp } from 'iso-time';

/**
 * .what = how near a lapse must be before `get` names the renew and `use` warns of it
 */
const LAPSE_NEAR = { days: 30 };

/**
 * .what = is a token's lapse near enough that its renew should be named?
 * .why = `get` and `use` both name the renew of a near lapse; one threshold keeps them in step
 * .note = a lapse already past is near too; each caller refuses or marks a lapsed token apart
 */
export const isBrainAuthTokenLapseNear = (input: {
  lapsesAt: IsoTimeStamp;
  now: IsoTimeStamp;
}): boolean => input.lapsesAt <= addDuration(input.now, LAPSE_NEAR);
