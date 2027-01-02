import { isMechPicked } from './isMechPicked';

const NONE = { role: null, skill: null, trigg: null };
const SKILL = 'skill://repo=surfschool/role=surfer/skill=wax.board';
const invoked = { skill: SKILL, trigg: 'cron://PT1H' };

const TEST_CASES = [
  {
    description: 'no pick has each',
    given: { pick: NONE },
    expect: { picked: true },
  },
  {
    description: 'its own skill',
    given: { pick: { ...NONE, skill: SKILL } },
    expect: { picked: true },
  },
  {
    description: 'a peer skill',
    given: { pick: { ...NONE, skill: `${SKILL}.twice` } },
    expect: { picked: false },
  },
  {
    description: 'its skill, on a trigg that it was not on',
    given: { pick: { ...NONE, skill: SKILL, trigg: 'call' } },
    expect: { picked: false },
  },
  {
    description: 'its own role',
    given: { pick: { ...NONE, role: { repo: 'surfschool', role: 'surfer' } } },
    expect: { picked: true },
  },
  {
    description: 'a role of the same name, of another repo',
    given: { pick: { ...NONE, role: { repo: '.this', role: 'surfer' } } },
    expect: { picked: false },
  },
];

describe('isMechPicked', () => {
  for (const thisCase of TEST_CASES)
    test(thisCase.description, () => {
      expect(isMechPicked({ ...thisCase.given, invoked })).toEqual(
        thisCase.expect.picked,
      );
    });
});
