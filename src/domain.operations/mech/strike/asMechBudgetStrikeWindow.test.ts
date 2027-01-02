import { asDurationInWords } from 'iso-time';

import { asMechBudgetStrikeWindow } from './asMechBudgetStrikeWindow';

const TEST_CASES = [
  { trigg: 'call', out: 'PT1H', words: '1h' },
  { trigg: 'hook://brain.onTool', out: 'PT1H', words: '1h' },
  { trigg: 'sock://github.events', out: 'PT1H', words: '1h' },
  { trigg: 'cron://PT5M', out: 'PT1H', words: '1h' },
  { trigg: 'cron://PT20M', out: 'PT1H', words: '1h' },
  { trigg: 'cron://PT21M', out: 'PT63M', words: '63m' },
  { trigg: 'cron://PT1H', out: 'PT3H', words: '3h' },
  { trigg: 'cron://PT8H', out: 'P1D', words: '1d' },
  { trigg: 'cron://PT9H', out: 'PT27H', words: '27h' },
  { trigg: 'cron://P1D', out: 'P3D', words: '3d' },
  { trigg: 'cron://P1W', out: 'P3W', words: '3w' },
  { trigg: 'cron://soon', out: 'PT1H', words: '1h' },
];

describe('asMechBudgetStrikeWindow', () => {
  for (const { trigg, out, words } of TEST_CASES)
    it(`${trigg} has ${out}, told as ${words}`, () => {
      const window = asMechBudgetStrikeWindow({ trigg });
      expect(window).toEqual(out);
      expect(asDurationInWords(window)).toEqual(words);
    });
});
