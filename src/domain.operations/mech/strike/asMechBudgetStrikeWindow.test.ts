import { asMechBudgetStrikeWindow } from './asMechBudgetStrikeWindow';

const TEST_CASES = [
  { trigg: 'call', out: 'PT1H' },
  { trigg: 'hook://brain.onTool', out: 'PT1H' },
  { trigg: 'sock://github.events', out: 'PT1H' },
  { trigg: 'cron://PT5M', out: 'PT1H' },
  { trigg: 'cron://PT20M', out: 'PT1H' },
  { trigg: 'cron://PT21M', out: 'PT63M' },
  { trigg: 'cron://PT1H', out: 'PT3H' },
  { trigg: 'cron://P1W', out: 'PT504H' },
  { trigg: 'cron://soon', out: 'PT1H' },
];

describe('asMechBudgetStrikeWindow', () => {
  for (const { trigg, out } of TEST_CASES)
    it(`${trigg} has ${out}`, () => {
      expect(asMechBudgetStrikeWindow({ trigg })).toEqual(out);
    });
});
