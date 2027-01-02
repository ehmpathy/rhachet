import { asMechNoticeWhoseOfSkill } from './asMechNoticeWhoseOfSkill';

const TEST_CASES = [
  {
    description: 'a skill of a role is told to those who carry that role',
    given: {
      skill: 'skill://repo=.this/role=any/skill=tide.watch',
      ifNone: 'everyone',
    },
    expect: {
      output: {
        kind: 'roles',
        roles: [{ repo: '.this', role: 'any' }],
        ifNone: 'everyone',
      },
    },
  },
  {
    description: 'no skill at all is told to everyone',
    given: { skill: null, ifNone: 'everyone' },
    expect: { output: { kind: 'everyone' } },
  },
] as const;

describe('asMechNoticeWhoseOfSkill', () => {
  for (const thisCase of TEST_CASES)
    test(thisCase.description, () => {
      expect(asMechNoticeWhoseOfSkill(thisCase.given)).toEqual(
        thisCase.expect.output,
      );
    });
});
