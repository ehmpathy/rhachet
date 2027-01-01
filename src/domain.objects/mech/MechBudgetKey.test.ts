import type {
  MechBoxBreachKey,
  MechBudgetKey,
  MechRateKey,
} from './MechBudgetKey';
import { MECH_BUDGET_KEYS } from './MechBudgetKey';

/**
 * .what = each key a type picks out, by hand; `npm run test:types` refuses one too many or one short
 */
const KEYS_RATE: Record<MechRateKey, true> = {
  'iron.cpu.rate': true,
  'iron.disk.rate': true,
};
const KEYS_BOX_BREACH: Record<MechBoxBreachKey, true> = {
  'iron.ram.size': true,
  'proc.depth': true,
};

const getAllKeys = (
  wanted: Partial<(typeof MECH_BUDGET_KEYS)[MechBudgetKey]>,
): string[] =>
  Object.entries(MECH_BUDGET_KEYS).flatMap(([key, facts]) =>
    Object.entries(wanted).every(
      ([name, value]) => facts[name as keyof typeof facts] === value,
    )
      ? [key]
      : [],
  );

describe('MechBudgetKey', () => {
  test('a rate slows an invocation, and every other key ends it', () => {
    expect(getAllKeys({ answer: 'spread' })).toEqual(Object.keys(KEYS_RATE));
    for (const key of getAllKeys({ answer: 'strike' }))
      expect(key).not.toMatch(/\.rate$/);
  });

  test("the keys a keeper's box may break are the ones that end it and bind the box", () => {
    expect(getAllKeys({ answer: 'strike', binds: 'box' })).toEqual(
      Object.keys(KEYS_BOX_BREACH),
    );
  });

  test('only a disk size may be zero: a skill that writes naught', () => {
    expect(getAllKeys({ least: 'zero' })).toEqual(['iron.disk.size']);
  });

  test('a disk is fenced by its skill alone, and summed over dirs', () => {
    expect(getAllKeys({ givenBy: 'skill-alone' })).toEqual([
      'iron.disk.size',
      'iron.disk.rate',
    ]);
    expect(getAllKeys({ sums: 'dirs' })).toEqual([
      'iron.disk.size',
      'iron.disk.rate',
    ]);
  });
});
