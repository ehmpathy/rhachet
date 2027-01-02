import { getOneMechInvocationAgeMs } from './getOneMechInvocationAgeMs';

const TEST_CASES = [
  {
    description:
      'one that began within the very hundredth that is read: naught',
    given: { born: { milliseconds: 5019.734512 }, uptimeMs: 5010 },
    expect: 0,
  },
  {
    description: 'one that began a hundredth before: that hundredth',
    given: { born: { milliseconds: 5009.999999 }, uptimeMs: 5010 },
    expect: 10,
  },
  {
    description: 'one aged past the boot, as a test ages it: all of it',
    given: { born: { milliseconds: -3_600_000 }, uptimeMs: 5010 },
    expect: 3_605_010,
  },
];

describe('getOneMechInvocationAgeMs', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(getOneMechInvocationAgeMs(thisCase.given)).toEqual(
        thisCase.expect,
      );
    }),
  );
});
