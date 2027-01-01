import { asAwsSsoDevicePriorEndedCause } from './asAwsSsoDevicePriorEndedCause';
import type { AwsSsoDevicePriorEndedCause } from './asAwsSsoDevicePriorEndedLine';
import type { AwsSsoDeviceRedeemOutcome } from './asAwsSsoDeviceRedeemOutcome';

const TEST_CASES: {
  description: string;
  given: { outcome: AwsSsoDeviceRedeemOutcome };
  expect: { output: AwsSsoDevicePriorEndedCause | null };
}[] = [
  {
    description: 'an expired code has ended, by expiry',
    given: { outcome: 'expired' },
    expect: { output: 'expired' },
  },
  {
    description: 'a declined code has ended, by the decline',
    given: { outcome: 'declined' },
    expect: { output: 'declined' },
  },
  {
    description: 'an unregistered client has ended the code',
    given: { outcome: 'unregistered' },
    expect: { output: 'unregistered' },
  },
  {
    description: 'a device code aws forgot has ended the code',
    given: { outcome: 'forgotten' },
    expect: { output: 'forgotten' },
  },
  {
    description: 'an unapproved code lives',
    given: { outcome: 'unapproved' },
    expect: { output: null },
  },
  {
    description: 'a slowed code lives',
    given: { outcome: 'slowed' },
    expect: { output: null },
  },
  {
    description: 'an unreachable aws is no end of the code',
    given: { outcome: 'unreachable' },
    expect: { output: null },
  },
];

describe('asAwsSsoDevicePriorEndedCause', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asAwsSsoDevicePriorEndedCause(thisCase.given)).toEqual(
        thisCase.expect.output,
      );
    }),
  );
});
