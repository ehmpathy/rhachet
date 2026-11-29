import { given, then } from 'test-fns';

import { asBootBudgetWriteTarget } from './asBootBudgetWriteTarget';

const ROLE = '/repo/.agent/repo=.this/role=any';

const TEST_CASES = [
  {
    description: 'the boot.yml of a .this role is its spec',
    path: `${ROLE}/boot.yml`,
    expect: 'spec',
  },
  {
    description: 'the readme of a .this role is its readme',
    path: `${ROLE}/readme.md`,
    expect: 'readme',
  },
  {
    description: 'a .md under briefs is a brief',
    path: `${ROLE}/briefs/rule.x.md`,
    expect: 'brief',
  },
  {
    description: 'a .md.min under briefs is a brief',
    path: `${ROLE}/briefs/deep/rule.x.md.min`,
    expect: 'brief',
  },
  {
    description: 'any file under skills is a skill',
    path: `${ROLE}/skills/say.sh`,
    expect: 'skill',
  },
  {
    description: 'a non-brief file under briefs boots naught',
    path: `${ROLE}/briefs/data.json`,
    expect: null,
  },
  {
    description: 'a role file outside the boot boots naught',
    path: `${ROLE}/keyrack.yml`,
    expect: null,
  },
  {
    description: 'a role of a linked repo is not a .this role',
    path: '/repo/.agent/repo=ehmpathy/role=mechanic/boot.yml',
    expect: null,
  },
  {
    description: 'a source file boots naught',
    path: '/repo/src/index.ts',
    expect: null,
  },
];

describe('asBootBudgetWriteTarget', () => {
  TEST_CASES.forEach((thisCase) =>
    given(thisCase.description, () => {
      then(`its kind is ${String(thisCase.expect)}`, () => {
        expect(
          asBootBudgetWriteTarget({ path: thisCase.path })?.kind ?? null,
        ).toEqual(thisCase.expect);
      });
    }),
  );

  given('a brief of the any role', () => {
    then('the target names its tree, role, and spec', () => {
      expect(
        asBootBudgetWriteTarget({ path: `${ROLE}/briefs/rule.x.md` }),
      ).toEqual({
        treeTop: '/repo',
        roleDir: ROLE,
        role: 'any',
        specRel: '.agent/repo=.this/role=any/boot.yml',
        kind: 'brief',
      });
    });
  });
});
