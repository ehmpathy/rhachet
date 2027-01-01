import { addDuration, asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import { asAwsSsoDeviceClaimWaitLine } from './asAwsSsoDeviceClaimWaitLine';
import { AWS_SSO_DEVICE_CLAIM_STALE_MS } from './awsSsoLoginBounds';

const claimedAt = asIsoTimeStamp('2027-01-01T10:00:00.000Z');
const at = (input: { ms: number }) =>
  asIsoTimeStamp(addDuration(claimedAt, { milliseconds: input.ms }));

describe('asAwsSsoDeviceClaimWaitLine', () => {
  given('[case1] a start claim a peer took just now', () => {
    when('[t0] the line is rendered', () => {
      const line = asAwsSsoDeviceClaimWaitLine({
        kind: 'start',
        claimedAt,
        until: claimedAt,
        indent: '   │  ',
      });

      then('it names the wait and the whole stale bound', () => {
        expect(line).toContain("waits on a peer's claim to start a login");
        expect(line).toContain(`${AWS_SSO_DEVICE_CLAIM_STALE_MS / 1000}s left`);
      });

      then('output matches snapshot', () => {
        expect(line).toMatchSnapshot();
      });
    });
  });

  given('[case2] a redeem claim 45s old', () => {
    when('[t0] the line is rendered', () => {
      then('it names the redeem and the seconds left of the bound', () => {
        const line = asAwsSsoDeviceClaimWaitLine({
          kind: 'redeem',
          claimedAt,
          until: at({ ms: 45_000 }),
          indent: '',
        });
        expect(line).toContain('to redeem its code');
        expect(line).toContain(
          `${(AWS_SSO_DEVICE_CLAIM_STALE_MS - 45_000) / 1000}s left`,
        );
      });
    });
  });

  given('[case3] a claim already past the bound', () => {
    when('[t0] the line is rendered', () => {
      then('it names 1s, never zero or a negative count', () => {
        const line = asAwsSsoDeviceClaimWaitLine({
          kind: 'start',
          claimedAt,
          until: at({ ms: AWS_SSO_DEVICE_CLAIM_STALE_MS + 5_000 }),
          indent: '',
        });
        expect(line).toContain(', 1s left');
      });
    });
  });
});
