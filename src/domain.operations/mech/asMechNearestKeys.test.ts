import { then } from 'test-fns';

import { asMechNearestKeys } from './asMechNearestKeys';

const CANDIDATES = [
  'ehmpathy.mechanic.forbid-cross-repo-access.fast',
  'ehmpathy.mechanic.forbid-cross-repo-access.stock',
  'ehmpathy.mechanic.check-permissions',
  'bhrain.driver.route-drive-onstop',
  'bhrain.driver.forbid-cross-route',
];

const TEST_CASES = [
  {
    description:
      'a cut-short name finds every key that contains it (vision case=7 [t0])',
    name: 'forbid-cros',
    expect: [
      'ehmpathy.mechanic.forbid-cross-repo-access.fast',
      'ehmpathy.mechanic.forbid-cross-repo-access.stock',
      'bhrain.driver.forbid-cross-route',
    ],
  },
  {
    description: 'a typo in one word finds its peers by the others',
    name: 'ehmpathy.mechanic.check-permisions',
    expect: [
      'ehmpathy.mechanic.forbid-cross-repo-access.fast',
      'ehmpathy.mechanic.forbid-cross-repo-access.stock',
      'ehmpathy.mechanic.check-permissions',
    ],
  },
  {
    description: 'the longest run of words wins over a shorter one',
    name: 'bhrain.driver.route',
    expect: ['bhrain.driver.route-drive-onstop'],
  },
  {
    description: 'a name that shares no run names the first three keys',
    name: 'zz',
    expect: CANDIDATES.slice(0, 3),
  },
  {
    description: 'no candidate names none',
    name: 'guard',
    candidates: [],
    expect: [],
  },
];

describe('asMechNearestKeys', () => {
  TEST_CASES.forEach((thisCase) =>
    then(thisCase.description, () => {
      expect(
        asMechNearestKeys({
          name: thisCase.name,
          candidates: thisCase.candidates ?? CANDIDATES,
        }),
      ).toEqual(thisCase.expect);
    }),
  );
});
