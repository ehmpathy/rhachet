import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import { asAwsSsoDeviceLoginEventLine } from './asAwsSsoDeviceLoginEventLine';

const INDENT = '   │  ';
const UNTIL = asIsoTimeStamp('2027-01-01T10:00:00.000Z');

describe('asAwsSsoDeviceLoginEventLine', () => {
  given('[case1] a prior code that expired', () => {
    when('[t0] the line is cast', () => {
      const line = asAwsSsoDeviceLoginEventLine({
        event: { kind: 'prior-ended', cause: 'expired' },
        until: UNTIL,
        indent: INDENT,
      });

      then('it says the prior code expired, and a fresh one follows', () => {
        expect(line).toEqual(
          [
            '   │  ├─ ✗ the prior code expired',
            '   │  │  └─ an approval of it is lost; a fresh one follows',
          ].join('\n'),
        );
      });
    });
  });

  given('[case2] a peer claimed the start of a login 10s ago', () => {
    when('[t0] the line is cast', () => {
      const line = asAwsSsoDeviceLoginEventLine({
        event: {
          kind: 'claim-wait',
          claim: {
            kind: 'start',
            claimedAt: asIsoTimeStamp('2027-01-01T09:59:50.000Z'),
          },
        },
        until: UNTIL,
        indent: INDENT,
      });

      then('it names the wait and the most seconds it can last', () => {
        expect(line).toEqual(
          "   │  ├─ ⏳ waits on a peer's claim to start a login, 50s left at most",
        );
      });
    });
  });

  given('[case3] a peer claimed the redeem of a code 10s ago', () => {
    when('[t0] the line is cast', () => {
      const line = asAwsSsoDeviceLoginEventLine({
        event: {
          kind: 'claim-wait',
          claim: {
            kind: 'redeem',
            claimedAt: asIsoTimeStamp('2027-01-01T09:59:50.000Z'),
          },
        },
        until: UNTIL,
        indent: INDENT,
      });

      then('it names a redeem, never a start', () => {
        expect(line).toEqual(
          "   │  ├─ ⏳ waits on a peer's claim to redeem its code, 50s left at most",
        );
      });
    });
  });
});
