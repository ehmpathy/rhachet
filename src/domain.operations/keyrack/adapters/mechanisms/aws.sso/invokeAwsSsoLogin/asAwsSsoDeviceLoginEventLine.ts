import type { IsoTimeStamp } from 'iso-time';

import { asAwsSsoDeviceClaimWaitLine } from './asAwsSsoDeviceClaimWaitLine';
import { asAwsSsoDevicePriorEndedLine } from './asAwsSsoDevicePriorEndedLine';
import type { AwsSsoDeviceLoginEvent } from './genAwsSsoDeviceLogin';

/**
 * .what = the line a device login says for one event it met
 * .why = every event renders through one place, so the caller prints them in the order they came
 */
export const asAwsSsoDeviceLoginEventLine = (input: {
  event: AwsSsoDeviceLoginEvent;
  until: IsoTimeStamp;
  indent: string;
}): string => {
  if (input.event.kind === 'prior-ended')
    return asAwsSsoDevicePriorEndedLine({
      cause: input.event.cause,
      indent: input.indent,
    });
  return asAwsSsoDeviceClaimWaitLine({
    ...input.event.claim,
    until: input.until,
    indent: input.indent,
  });
};
