import { asAwsSsoDeviceIntervalNext } from './asAwsSsoDeviceIntervalNext';

const TEST_CASES = [
  {
    description: 'a slow down adds five seconds',
    given: { outcome: 'slowed' as const },
    expect: { output: { seconds: 10 } },
  },
  {
    description: 'an unapproved answer keeps the interval',
    given: { outcome: 'unapproved' as const },
    expect: { output: { seconds: 5 } },
  },
];

describe('asAwsSsoDeviceIntervalNext', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(
        asAwsSsoDeviceIntervalNext({
          interval: { seconds: 5 },
          outcome: thisCase.given.outcome,
        }),
      ).toEqual(thisCase.expect.output);
    }),
  );
});
