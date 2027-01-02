import type { RoleHooksOnBrain } from '@src/domain.objects/RoleHooksOnBrain';

import { asRepoThisRole } from './asRepoThisRole';

const ON_BRAIN: RoleHooksOnBrain = {
  onStop: [{ command: 'rhx tide.check', timeout: 'PT10S' }],
};

const ROLE = {
  slug: 'surfer',
  name: 'surfer',
  purpose: "the repo's own surfer role",
  readme: { uri: '/beach/.agent/repo=.this/role=surfer/readme.md' },
  traits: [],
  skills: { dirs: [] },
  briefs: { dirs: [] },
  repo: '.this',
};

const TEST_CASES = [
  {
    description: 'a role with hooks carries them',
    given: { onBrain: ON_BRAIN },
    expect: { output: { ...ROLE, hooks: { onBrain: ON_BRAIN } } },
  },
  {
    description: 'a role with none has no key for them',
    given: { onBrain: null },
    expect: { output: ROLE },
  },
];

describe('asRepoThisRole', () => {
  for (const thisCase of TEST_CASES)
    test(thisCase.description, () => {
      expect(
        asRepoThisRole({
          gitroot: '/beach',
          roleSlug: 'surfer',
          ...thisCase.given,
        }),
      ).toStrictEqual(thisCase.expect.output);
    });
});
