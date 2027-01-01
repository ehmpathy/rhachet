import { asMechQuarantineRefuser } from './asMechQuarantineRefuser';

const TEST_CASES = [
  {
    description: 'a hook is turned away by the dispatcher',
    given: { trigg: 'hook://brain.onStop' },
    expect: { output: 'brain.hooks.dispatch' },
  },
  {
    description: 'a call is turned away by rhx',
    given: { trigg: 'call' },
    expect: { output: 'rhx' },
  },
  {
    description: 'a cron is turned away by rhx',
    given: { trigg: 'cron://PT1H' },
    expect: { output: 'rhx' },
  },
  {
    description: 'on every trigg, both are named',
    given: { trigg: null },
    expect: { output: 'rhx, and brain.hooks.dispatch for a hook' },
  },
];

describe('asMechQuarantineRefuser', () => {
  for (const thisCase of TEST_CASES)
    test(thisCase.description, () => {
      expect(asMechQuarantineRefuser(thisCase.given)).toEqual(
        thisCase.expect.output,
      );
    });
});
