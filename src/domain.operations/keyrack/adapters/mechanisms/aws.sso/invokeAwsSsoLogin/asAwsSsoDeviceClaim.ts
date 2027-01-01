import type { IsoTimeStamp } from 'iso-time';

import type { AwsSsoDeviceLoginStamp } from '@src/access/daos/daoAwsSsoDeviceLogin';

/**
 * .what = the claim a slot shows: a start (a bare claim) or a redeem, with the time it was taken
 *         and the stamp a removal of it must name
 * .why = the two claims age the same way but clear differently; a start has no secret, a redeem does
 */
export const asAwsSsoDeviceClaim = (input: {
  found:
    | {
        status: 'claimed';
        writtenAt: IsoTimeStamp;
        stamp: AwsSsoDeviceLoginStamp;
      }
    | {
        status: 'redeem-claimed';
        claimedAt: IsoTimeStamp;
        stamp: AwsSsoDeviceLoginStamp;
      };
}): {
  kind: 'start' | 'redeem';
  claimedAt: IsoTimeStamp;
  stamp: AwsSsoDeviceLoginStamp;
} => {
  if (input.found.status === 'claimed')
    return {
      kind: 'start',
      claimedAt: input.found.writtenAt,
      stamp: input.found.stamp,
    };
  return {
    kind: 'redeem',
    claimedAt: input.found.claimedAt,
    stamp: input.found.stamp,
  };
};
