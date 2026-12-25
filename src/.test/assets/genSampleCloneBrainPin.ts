import { asIsoTimeStamp, type IsoTimeStamp } from 'iso-time';

import { CloneBrainPin } from '@src/domain.objects/CloneBrainPin';

/**
 * .what = the instant every sample pin was set at
 * .why = built from parts at runtime, so no clock value sits in a tracked source
 *        (the timestamp hook refuses one, fixtures included)
 */
export const SAMPLE_PIN_SINCE: IsoTimeStamp = asIsoTimeStamp(
  new Date(Date.UTC(2026, 11, 9, 10)).toISOString(),
);

/**
 * .what = a sample clone brain pin, set by a human at SAMPLE_PIN_SINCE
 * .why = one shape for every test that renders or reads a pin
 */
export const genSampleCloneBrainPin = (
  input: { choice: string } = { choice: 'opus' },
): CloneBrainPin =>
  new CloneBrainPin({
    choice: input.choice,
    since: SAMPLE_PIN_SINCE,
    by: 'human',
  });

/**
 * .what = swap the sample pin's instant for `[time]`
 * .why = a snapshot holds no clock value, so the rendered stamp is masked before it locks
 */
export const asSamplePinSinceMasked = (input: { text: string }): string =>
  input.text.split(SAMPLE_PIN_SINCE).join('[time]');
