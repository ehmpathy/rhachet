import type { RoleContentDefect } from '@src/domain.objects/RoleContentDefect';

import { isRoleContentDefectOfConsumer } from './isRoleContentDefectOfConsumer';

const asDefect = (input: {
  repo: string;
  pathToFile: string;
}): RoleContentDefect => ({
  kind: 'orphan-min',
  ref: { repo: input.repo, role: 'mechanic' },
  pathToFile: input.pathToFile,
  detail: null,
});

const TEST_CASES = [
  {
    description: 'a .this role defect is the consumer own',
    given: {
      repo: '.this',
      pathToFile: '.agent/repo=.this/role=mechanic/briefs/gone.md.min',
    },
    expect: true,
  },
  {
    description:
      'a file a mod supplies is the consumer own, whatever role it mods',
    given: {
      repo: 'ehmpathy',
      pathToFile: '.agent/repo=.mods/role=mechanic/briefs/gone.md.min',
    },
    expect: true,
  },
  {
    description: 'a published file of an upstream role is the supplier own',
    given: {
      repo: 'ehmpathy',
      pathToFile: '.agent/repo=ehmpathy/role=mechanic/briefs/gone.md.min',
    },
    expect: false,
  },
];

describe('isRoleContentDefectOfConsumer', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      expect(
        isRoleContentDefectOfConsumer({ defect: asDefect(thisCase.given) }),
      ).toEqual(thisCase.expect);
    }),
  );
});
