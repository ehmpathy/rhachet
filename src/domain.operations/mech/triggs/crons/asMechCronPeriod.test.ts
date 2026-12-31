import { asMechCronPeriod } from './asMechCronPeriod';

describe('asMechCronPeriod', () => {
  describe('a period, written the one way', () => {
    for (const duration of [
      'PT1M',
      'PT20M',
      'PT90M',
      'PT1H',
      'PT5H',
      'PT36H',
      'P1D',
      'P1W',
      'P10D',
    ])
      test(duration, () => {
        expect(asMechCronPeriod({ duration })).toEqual({
          period: duration,
          lack: null,
        });
      });
  });

  describe('no period, or not as it is written', () => {
    for (const [duration, lack] of [
      ['PT60M', "'PT1H'"],
      ['PT1H30M', "'PT90M'"],
      ['PT24H', "'P1D'"],
      ['P7D', "'P1W'"],
      ['PT3600S', "'PT1H'"],
      ['PT90S', 'whole minutes'],
      ['PT0S', 'whole minutes'],
      ['PT0.5S', 'whole minutes'],
      ['P1M', 'not always as long'],
      ['P1Y', 'not always as long'],
      ['1h', 'no duration'],
      ['', 'no duration'],
    ] as const)
      test(`'${duration}'`, () => {
        const read = asMechCronPeriod({ duration });
        expect(read.period).toEqual(null);
        expect(read.lack).toContain(lack);
      });
  });
});
