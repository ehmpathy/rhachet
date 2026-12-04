import { asKeyrackUnlockAskRerun } from './asKeyrackUnlockAskRerun';

const ASK_BARE = {
  owner: null,
  env: null,
  key: null,
  org: null,
  reach: null,
  duration: null,
  json: false,
};

const TEST_CASES = [
  {
    description: 'a keyed human ask repeats the unlock of that key',
    given: { ...ASK_BARE, env: 'test', key: 'AWS_PROFILE' },
    expect: 'rhx keyrack unlock --env test --key AWS_PROFILE',
  },
  {
    description: 'a keyed json ask repeats the unlock with its json flag',
    given: { ...ASK_BARE, env: 'test', key: 'AWS_PROFILE', json: true },
    expect: 'rhx keyrack unlock --env test --key AWS_PROFILE --json',
  },
  {
    description: 'a bulk ask repeats the bulk, with owner and env',
    given: { ...ASK_BARE, owner: 'ehmpath', env: 'prep', json: true },
    expect: 'rhx keyrack unlock --owner ehmpath --env prep --json',
  },
  {
    description: 'an org filter, a reach, and a duration ride along',
    given: {
      ...ASK_BARE,
      env: 'test',
      key: 'AWS_PROFILE',
      org: '@this',
      reach: 'grove',
      duration: '2h',
    },
    expect:
      'rhx keyrack unlock --env test --key AWS_PROFILE --org @this --reach grove --duration 2h',
  },
  {
    description: 'a bare human ask repeats the bare unlock',
    given: ASK_BARE,
    expect: 'rhx keyrack unlock',
  },
];

describe('asKeyrackUnlockAskRerun', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      expect(asKeyrackUnlockAskRerun(thisCase.given)).toEqual(thisCase.expect);
    }),
  );
});
