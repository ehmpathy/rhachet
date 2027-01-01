import { asAwsSsoDeviceRedeemDisposition } from './asAwsSsoDeviceRedeemDisposition';

const TEST_CASES = [
  { outcome: 'unapproved', expected: 'return' },
  { outcome: 'slowed', expected: 'return' },
  { outcome: 'unreachable', expected: 'return' },
  { outcome: 'untrusted', expected: 'return' },
  { outcome: 'unknown', expected: 'return' },
  { outcome: 'approved', expected: 'drop' },
  { outcome: 'expired', expected: 'drop' },
  { outcome: 'declined', expected: 'drop' },
  { outcome: 'unregistered', expected: 'drop' },
  { outcome: 'forgotten', expected: 'drop' },
  { outcome: 'scope-refused', expected: 'drop' },
  { outcome: 'request-refused', expected: 'drop' },
] as const;

describe('asAwsSsoDeviceRedeemDisposition', () => {
  TEST_CASES.forEach((thisCase) =>
    test(`${thisCase.outcome} → ${thisCase.expected}`, () => {
      expect(
        asAwsSsoDeviceRedeemDisposition({ outcome: thisCase.outcome }),
      ).toEqual(thisCase.expected);
    }),
  );
});
