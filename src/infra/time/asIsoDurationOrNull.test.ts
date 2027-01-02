import { asIsoDurationOrNull } from './asIsoDurationOrNull';

const TEST_CASES: { description: string; given: unknown; expect: unknown }[] = [
  { description: 'seconds', given: 'PT90S', expect: 'PT90S' },
  { description: 'part of one', given: 'PT0.8S', expect: 'PT0.8S' },
  { description: 'days and hours', given: 'P1DT2H', expect: 'P1DT2H' },
  { description: 'a short form', given: '90s', expect: null },
  { description: 'no part', given: 'PT', expect: null },
  { description: 'below zero', given: '-PT1S', expect: null },
  { description: 'empty', given: '', expect: null },
  { description: 'a number', given: 90, expect: null },
  { description: 'null', given: null, expect: null },
];

describe('asIsoDurationOrNull', () => {
  for (const thisCase of TEST_CASES)
    test(thisCase.description, () => {
      expect(asIsoDurationOrNull({ value: thisCase.given })).toEqual(
        thisCase.expect,
      );
    });
});
