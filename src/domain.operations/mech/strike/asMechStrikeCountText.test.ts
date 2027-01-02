import { asMechStrikeCountText } from './asMechStrikeCountText';

const TEST_CASES = [
  {
    description: 'the first within an hour',
    given: { count: 1, window: 'PT1H' },
    expect: 'strike = 1 of 3 in 1h',
  },
  {
    description: 'the third of a weekly cron',
    given: { count: 3, window: 'P3W' },
    expect: 'strike = 3 of 3 in 3w',
  },
  {
    description: 'more than it takes',
    given: { count: 4, window: 'PT1H' },
    expect: 'strike = 4 in 1h',
  },
] as const;

describe('asMechStrikeCountText', () => {
  for (const thisCase of TEST_CASES)
    test(thisCase.description, () => {
      expect(asMechStrikeCountText(thisCase.given)).toEqual(thisCase.expect);
    });
});
