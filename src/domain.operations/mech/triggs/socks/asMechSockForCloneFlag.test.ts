import { asMechSockForCloneFlag } from './asMechSockForCloneFlag';

const SERIAL = '5c1f09aa-0000-4000-8000-000000000000';

const TEST_CASES = [
  {
    description: 'no clone has no flag',
    given: { clone: null, found: null },
    expect: [],
  },
  {
    description: 'a clone with a slug is named by it',
    given: { clone: SERIAL, found: { slug: 'driver' } },
    expect: ['--for-clone @:driver'],
  },
  {
    description: 'a clone with none is named by its short serial',
    given: { clone: SERIAL, found: { slug: null } },
    expect: ['--for-clone @:5c1f09aa'],
  },
  {
    description: 'a clone that is gone is named whole, to be found at all',
    given: { clone: SERIAL, found: null },
    expect: [`--for-clone @:${SERIAL}`],
  },
];

describe('asMechSockForCloneFlag', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asMechSockForCloneFlag(thisCase.given)).toEqual(thisCase.expect);
    }),
  );
});
