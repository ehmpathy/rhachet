import { then } from 'test-fns';

import { asMechCpuRateOfPoll } from './asMechCpuRateOfPoll';

describe('asMechCpuRateOfPoll', () => {
  const CASES: Array<{
    description: string;
    input: Parameters<typeof asMechCpuRateOfPoll>[0];
    expect: number;
  }> = [
    {
      description: 'per minute: 3s of cpu in 60s is 3000 ms per minute',
      input: {
        nsec: 13_000_000_000,
        priorNsec: 10_000_000_000,
        elapsedS: 60,
        isPerMinute: true,
        pollIntervalS: 300,
      },
      expect: 3000,
    },
    {
      description: 'per minute: 3s of cpu in 300s is 600 ms per minute',
      input: {
        nsec: 13_000_000_000,
        priorNsec: 10_000_000_000,
        elapsedS: 300,
        isPerMinute: true,
        pollIntervalS: 300,
      },
      expect: 600,
    },
    {
      description:
        'per poll interval: 3s of cpu in 300s, at a 300s interval, is 3000 ms',
      input: {
        nsec: 13_000_000_000,
        priorNsec: 10_000_000_000,
        elapsedS: 300,
        isPerMinute: false,
        pollIntervalS: 300,
      },
      expect: 3000,
    },
    {
      description:
        'per poll interval: a read late by half again scales down to the interval',
      input: {
        nsec: 13_000_000_000,
        priorNsec: 10_000_000_000,
        elapsedS: 450,
        isPerMinute: false,
        pollIntervalS: 300,
      },
      expect: 2000,
    },
    {
      description: 'zero spent is a rate of zero',
      input: {
        nsec: 10_000_000_000,
        priorNsec: 10_000_000_000,
        elapsedS: 300,
        isPerMinute: true,
        pollIntervalS: 300,
      },
      expect: 0,
    },
    {
      description: 'a sub-ms spend floors to zero',
      input: {
        nsec: 10_000_900_000,
        priorNsec: 10_000_000_000,
        elapsedS: 300,
        isPerMinute: false,
        pollIntervalS: 300,
      },
      expect: 0,
    },
  ];
  CASES.forEach((thisCase) =>
    then(thisCase.description, () => {
      expect(asMechCpuRateOfPoll(thisCase.input)).toEqual(thisCase.expect);
    }),
  );
});
