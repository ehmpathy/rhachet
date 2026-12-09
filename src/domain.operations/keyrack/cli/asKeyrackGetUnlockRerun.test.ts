import { asKeyrackGetUnlockRerun } from './asKeyrackGetUnlockRerun';

const TEST_CASES = [
  {
    description:
      'a value ask for one key repeats the get with its payload flag',
    given: {
      key: 'AWS_PROFILE',
      env: 'test',
      owner: null,
      reach: null,
      output: 'value' as const,
    },
    expect:
      'rhx keyrack get --key AWS_PROFILE --env test --unlock --output value',
  },
  {
    description: 'a json ask keeps its json flag',
    given: {
      key: 'AWS_PROFILE',
      env: 'test',
      owner: null,
      reach: null,
      output: 'json' as const,
    },
    expect:
      'rhx keyrack get --key AWS_PROFILE --env test --unlock --output json',
  },
  {
    description: 'a vibes ask adds no output flag',
    given: {
      key: 'AWS_PROFILE',
      env: null,
      owner: null,
      reach: null,
      output: 'vibes' as const,
    },
    expect: 'rhx keyrack get --key AWS_PROFILE --unlock',
  },
  {
    description: 'a repo sweep repeats the sweep, with owner and env',
    given: {
      key: null,
      env: 'prep',
      owner: 'ehmpath',
      reach: null,
      output: 'json' as const,
    },
    expect:
      'rhx keyrack get --for repo --env prep --owner ehmpath --unlock --output json',
  },
  {
    description: 'an explicit reach rides along',
    given: {
      key: 'AWS_PROFILE',
      env: 'test',
      owner: null,
      reach: 'grove',
      output: 'value' as const,
    },
    expect:
      'rhx keyrack get --key AWS_PROFILE --env test --reach grove --unlock --output value',
  },
];

describe('asKeyrackGetUnlockRerun', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      expect(asKeyrackGetUnlockRerun(thisCase.given)).toEqual(thisCase.expect);
    }),
  );
});
