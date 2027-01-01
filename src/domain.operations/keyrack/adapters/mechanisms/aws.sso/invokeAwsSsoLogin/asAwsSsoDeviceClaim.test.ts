import { asIsoTimeStamp } from 'iso-time';

import { asAwsSsoDeviceClaim } from './asAwsSsoDeviceClaim';

const AT = asIsoTimeStamp('2027-01-01T10:00:00.000Z');
const STAMP = { ino: 42, mtimeMs: 1_798_797_600_000, hash: '0123456789abcdef' };

describe('asAwsSsoDeviceClaim', () => {
  test('a bare claim is a start, aged by when it was written, with its stamp', () => {
    expect(
      asAwsSsoDeviceClaim({
        found: { status: 'claimed', writtenAt: AT, stamp: STAMP },
      }),
    ).toEqual({ kind: 'start', claimedAt: AT, stamp: STAMP });
  });

  test('a redeem claim is a redeem, aged by when it was claimed, with its stamp', () => {
    expect(
      asAwsSsoDeviceClaim({
        found: { status: 'redeem-claimed', claimedAt: AT, stamp: STAMP },
      }),
    ).toEqual({ kind: 'redeem', claimedAt: AT, stamp: STAMP });
  });
});
