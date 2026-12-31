import type { MechBudgetKey } from '@src/domain.objects/mech/MechBudgetKey';

import { asMechKeysUnkeptText } from './asMechKeysUnkeptText';

const asText = (keys: MechBudgetKey[]): string | null =>
  asMechKeysUnkeptText({
    skill: 'skill://repo=surfschool/role=surfer/skill=wax.board',
    trigg: 'call',
    keys,
    kernel: '5.15.0-91-generic',
  });

const TEST_CASES: { description: string; given: { keys: MechBudgetKey[] } }[] =
  [
    {
      description: 'a disk key, on a kernel too old for it',
      given: { keys: ['iron.disk.size'] },
    },
    {
      description: 'a cap that systemd was slow to set',
      given: { keys: ['iron.ram.size'] },
    },
    {
      description: 'some of each, and one said twice',
      given: {
        keys: [
          'iron.disk.size',
          'proc.depth',
          'iron.disk.rate',
          'iron.disk.size',
        ],
      },
    },
  ];

describe('asMechKeysUnkeptText', () => {
  TEST_CASES.forEach((thisCase) =>
    test(`${thisCase.description}: which, and what to do`, () => {
      const text = asText(thisCase.given.keys);
      expect(text).toContain('wax.board ran without');
      expect(text).toMatchSnapshot();
    }),
  );
  test('each key was kept: not a word', () => {
    expect(asText([])).toEqual(null);
  });
});
