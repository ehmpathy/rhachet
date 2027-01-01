import { asIsoTimeStamp } from 'iso-time';

import { AWS_SSO_DEVICE_CLAIM_STALE_MS } from './awsSsoLoginBounds';
import { isAwsSsoDeviceClaimStale } from './isAwsSsoDeviceClaimStale';

const UNTIL = asIsoTimeStamp('2027-01-01T10:00:00.000Z');
const asClaimedAgo = (input: { ms: number }) =>
  asIsoTimeStamp(new Date(new Date(UNTIL).getTime() - input.ms));

const TEST_CASES = [
  {
    description: '[i004] a fresh claim is not stale',
    given: { claimedAt: asClaimedAgo({ ms: 1_000 }) },
    expect: { output: false },
  },
  {
    description: '[i004] a claim past the stale bound is stale',
    given: {
      claimedAt: asClaimedAgo({ ms: AWS_SSO_DEVICE_CLAIM_STALE_MS + 1_000 }),
    },
    expect: { output: true },
  },
  {
    description: 'a claim whose moment cannot be read is treated as stale',
    given: { claimedAt: null },
    expect: { output: true },
  },
];

describe('isAwsSsoDeviceClaimStale', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(
        isAwsSsoDeviceClaimStale({
          claimedAt: thisCase.given.claimedAt,
          until: UNTIL,
        }),
      ).toEqual(thisCase.expect.output);
    }),
  );
});
