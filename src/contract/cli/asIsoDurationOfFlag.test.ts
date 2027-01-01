import { ConstraintError, getError } from 'helpful-errors';

import { asIsoDurationOfFlag } from './asIsoDurationOfFlag';

const FLAG = { flag: '--since', sample: 'P7D' } as const;

const TEST_CASES = [
  { description: 'a flag left out is null', raw: undefined, output: null },
  { description: 'an hour', raw: 'PT1H', output: 'PT1H' },
  { description: 'thirty days', raw: 'P30D', output: 'P30D' },
];

const CASES_REFUSED = [
  { description: 'a span in letters of its own', raw: '-1m' },
  { description: 'a word', raw: 'soon' },
  { description: 'a span of no length', raw: 'PT0S' },
];

describe('asIsoDurationOfFlag', () => {
  for (const { description, raw, output } of TEST_CASES)
    test(description, () => {
      expect(asIsoDurationOfFlag({ ...FLAG, raw })).toEqual(output);
    });

  for (const { description, raw } of CASES_REFUSED)
    test(`${description} is refused, by the flag and with a sample`, async () => {
      const error = await getError(async () =>
        asIsoDurationOfFlag({ ...FLAG, raw }),
      );
      expect(error).toBeInstanceOf(ConstraintError);
      expect(error.message).toContain(
        `--since takes a span, and "${raw}" is none`,
      );
      expect(error.message).toContain('write it as --since P7D');
    });
});
