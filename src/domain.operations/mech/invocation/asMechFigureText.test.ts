import { asMechFigureText } from './asMechFigureText';

const TEST_CASES = [
  { figure: 'PT1.18S', out: '1.18s' },
  { figure: 'PT0S', out: '0s' },
  { figure: 'PT15.144S', out: '15.14s' },
  { figure: 'PT59.999S', out: '1m' },
  { figure: 'PT61.2S', out: '1m 1s' },
  { figure: 'PT7260S', out: '2h 1m' },
  { figure: 'PT1H', out: '1h' },
  { figure: 'B 1688207360', out: 'MiB 1610' },
  { figure: 'KiB 924824', out: 'MiB 903' },
  { figure: 'KiB 5120', out: 'MiB 5' },
  { figure: 'KiB 1300', out: 'KiB 1300' },
  { figure: 'MiB 512', out: 'MiB 512' },
  { figure: 'B/s 52428800', out: 'MiB/s 50' },
  { figure: 'TASK 4', out: 'TASK 4' },
  { figure: 'CORE 0.251', out: 'CORE 0.25' },
] as const;

describe('asMechFigureText', () => {
  for (const { figure, out } of TEST_CASES)
    it(`${figure} is ${out}`, () => {
      expect(asMechFigureText({ figure })).toEqual(out);
    });
});
