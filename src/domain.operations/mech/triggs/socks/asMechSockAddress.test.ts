import { asMechSockAddress } from './asMechSockAddress';

const TEST_CASES = [
  {
    description: 'a sock is its address',
    address: 'sock://github.events',
    expect: 'sock://github.events',
  },
  {
    description: 'a cron is none',
    address: 'cron://PT1H',
    expect: null,
  },
  {
    description: 'a sock with no source is none',
    address: 'sock://',
    expect: null,
  },
  {
    description: 'a hook is none',
    address: 'hook://brain.onStop',
    expect: null,
  },
];

describe('asMechSockAddress', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asMechSockAddress({ address: thisCase.address })).toEqual(
        thisCase.expect,
      );
    }),
  );
});
