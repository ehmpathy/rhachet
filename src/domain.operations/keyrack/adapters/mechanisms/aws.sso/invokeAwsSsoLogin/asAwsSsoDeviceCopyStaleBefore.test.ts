import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import { asAwsSsoDeviceCopyStaleBefore } from './asAwsSsoDeviceCopyStaleBefore';
import { AWS_SSO_DEVICE_CLAIM_STALE_MS } from './awsSsoLoginBounds';

describe('asAwsSsoDeviceCopyStaleBefore', () => {
  given('[case1] a moment now', () => {
    when('[t0] the stale bound of a copy is cast', () => {
      then('[i003] it is the claim bound before now', () => {
        const until = asIsoTimeStamp('2027-01-01T10:00:00.000Z');
        expect(
          Date.parse(until) -
            Date.parse(asAwsSsoDeviceCopyStaleBefore({ until })),
        ).toEqual(AWS_SSO_DEVICE_CLAIM_STALE_MS);
      });
    });
  });
});
