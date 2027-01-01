import { ConstraintError, getError } from 'helpful-errors';

import { asMechQuarantineReasonChecked } from './asMechQuarantineReasonChecked';

const SKILL = 'skill://repo=.this/role=any/skill=say.hello';
const CLONE = '5c1f09aa-0000-4000-8000-000000000000';

const CASES_REFUSED = [
  {
    description: 'one of no skill and no trigg',
    given: {
      reach: { skill: null, trigg: null, clone: null },
      reason: 'it floods',
    },
    expect: { message: 'a quarantine is of a skill, a trigg, or both' },
  },
  {
    description: 'one with no reason',
    given: { reach: { skill: SKILL, trigg: null, clone: null }, reason: null },
    expect: { message: 'a quarantine by hand needs a reason' },
  },
  {
    description: 'one whose reason is blank',
    given: { reach: { skill: SKILL, trigg: null, clone: null }, reason: '  ' },
    expect: { message: 'a quarantine by hand needs a reason' },
  },
  {
    description: 'a cron for one clone',
    given: {
      reach: { skill: SKILL, trigg: 'cron://PT1M', clone: CLONE },
      reason: 'it floods',
    },
    expect: { message: 'a cron serves no one clone' },
  },
];

describe('asMechQuarantineReasonChecked', () => {
  test('a reason comes back with no blanks around it', () => {
    expect(
      asMechQuarantineReasonChecked({
        reach: { skill: SKILL, trigg: 'hook://brain.onStop', clone: CLONE },
        reason: ' it floods ',
      }),
    ).toEqual('it floods');
  });

  for (const thisCase of CASES_REFUSED)
    test(`${thisCase.description} is refused`, async () => {
      const error = await getError(async () =>
        asMechQuarantineReasonChecked(thisCase.given),
      );
      expect(error).toBeInstanceOf(ConstraintError);
      expect(error.message).toContain(thisCase.expect.message);
    });
});
