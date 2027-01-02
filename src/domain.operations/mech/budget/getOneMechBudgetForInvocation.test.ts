import type { MechBudget } from '@src/domain.objects/mech/MechBudget';
import {
  MECH_BUDGET_KEYS,
  MECH_BUDGET_KEYS_LISTED,
  type MechBudgetValues,
} from '@src/domain.objects/mech/MechBudgetKey';
import type { MechBudgetLayers } from '@src/domain.objects/mech/MechBudgetLayers';
import { asMechBudgetOfManifestBudget } from '@src/domain.operations/mech/manifest/asMechBudgetOfManifestBudget';
import { asMechManifestBudgetOfValues } from '@src/domain.operations/mech/manifest/asMechManifestBudgetOfValues';

import { getOneMechBudgetForInvocation } from './getOneMechBudgetForInvocation';

const asBudget = (values: MechBudgetValues): MechBudget =>
  asMechBudgetOfManifestBudget({
    budget: asMechManifestBudgetOfValues({ values, reason: null }),
  });
const asWall = (wall: 'PT1S' | 'PT2S' | 'PT3S' | 'PT4S' | 'PT5S' | 'PT6S') =>
  asBudget({ 'time.wall': wall });
const asLayers = (given: {
  default?: MechBudget;
  maximum?: MechBudget;
}): MechBudgetLayers => ({
  sum: asBudget({}),
  per: {
    default: given.default ?? asBudget({}),
    maximum: given.maximum ?? asBudget({}),
  },
});

type Given = Partial<Parameters<typeof getOneMechBudgetForInvocation>[0]>;
const getLimits = (given: Given) =>
  getOneMechBudgetForInvocation({
    trigg: null,
    skill: null,
    role: null,
    repo: null,
    limit: null,
    ...given,
  });

/** which value of `time.wall` binds, and by whom it was said */
const CASES: {
  description: string;
  given: Given;
  expect: { value: string; from: string } | null;
}[] = [
  { description: 'no one wrote one', given: {}, expect: null },
  {
    description: 'the trigg, before its skill and each default',
    given: {
      trigg: asWall('PT4S'),
      skill: asWall('PT3S'),
      role: asLayers({ default: asWall('PT2S') }),
      repo: asLayers({ default: asWall('PT1S') }),
    },
    expect: { value: 'PT4S', from: 'trigg' },
  },
  {
    description: 'the skill, before each default',
    given: {
      skill: asWall('PT3S'),
      role: asLayers({ default: asWall('PT2S') }),
      repo: asLayers({ default: asWall('PT1S') }),
    },
    expect: { value: 'PT3S', from: 'skill' },
  },
  {
    description: "the role's default, before the repo's",
    given: {
      role: asLayers({ default: asWall('PT2S') }),
      repo: asLayers({ default: asWall('PT1S') }),
    },
    expect: { value: 'PT2S', from: 'role.per.default' },
  },
  {
    description: "the repo's default, where no one else has one",
    given: { repo: asLayers({ default: asWall('PT1S') }) },
    expect: { value: 'PT1S', from: 'repo.per.default' },
  },
  {
    description: "the role's maximum, the lowest of three",
    given: {
      skill: asWall('PT6S'),
      role: asLayers({ maximum: asWall('PT1S') }),
      repo: asLayers({ maximum: asWall('PT2S') }),
      limit: asWall('PT3S'),
    },
    expect: { value: 'PT1S', from: 'role.per.maximum' },
  },
  {
    description: "the repo's maximum, the lowest of three",
    given: {
      skill: asWall('PT6S'),
      role: asLayers({ maximum: asWall('PT2S') }),
      repo: asLayers({ maximum: asWall('PT1S') }),
      limit: asWall('PT3S'),
    },
    expect: { value: 'PT1S', from: 'repo.per.maximum' },
  },
  {
    description: "the repo's limit of the trigg, the lowest of three",
    given: {
      trigg: asWall('PT6S'),
      role: asLayers({ maximum: asWall('PT2S') }),
      repo: asLayers({ maximum: asWall('PT3S') }),
      limit: asWall('PT1S'),
    },
    expect: { value: 'PT1S', from: 'repo.trigg' },
  },
  {
    description: 'a maximum with no value under it is the value',
    given: { repo: asLayers({ maximum: asWall('PT5S') }) },
    expect: { value: 'PT5S', from: 'repo.per.maximum' },
  },
  {
    description: "a trigg's limit alone is the value",
    given: { limit: asWall('PT5S') },
    expect: { value: 'PT5S', from: 'repo.trigg' },
  },
  {
    description: 'a value just at its maximum is its own',
    given: {
      skill: asWall('PT5S'),
      repo: asLayers({ maximum: asWall('PT5S') }),
    },
    expect: { value: 'PT5S', from: 'skill' },
  },
];

/** a value for each key, to set all of them in one layer */
const VALUES: Required<MechBudgetValues> = {
  'time.wall': 'PT9S',
  'time.cpu': 'PT8S',
  'iron.cpu.rate': 'CORE 2',
  'iron.ram.size': 'MiB 64',
  'iron.disk.size': 'GiB 1',
  'iron.disk.rate': 'MiB/s 5',
  'proc.width': 'TASK 4',
  'proc.depth': 'TASK 32',
};

describe('getOneMechBudgetForInvocation', () => {
  CASES.forEach((thisCase) =>
    test(`the wall is by: ${thisCase.description}`, () => {
      expect(getLimits(thisCase.given)['time.wall']).toEqual(thisCase.expect);
    }),
  );

  test('each key is chosen alone, whatever unit it was written in', () => {
    const limits = getLimits({
      skill: asBudget({ 'iron.ram.size': 'MiB 2048', 'time.cpu': 'PT1S' }),
      role: asLayers({ default: asBudget({ 'time.wall': 'PT9S' }) }),
      repo: asLayers({ maximum: asBudget({ 'iron.ram.size': 'GiB 1' }) }),
    });
    expect(limits).toEqual({
      'time.wall': { value: 'PT9S', from: 'role.per.default' },
      'time.cpu': { value: 'PT1S', from: 'skill' },
      'iron.cpu.rate': null,
      'iron.ram.size': { value: 'GiB 1', from: 'repo.per.maximum' },
      'iron.disk.size': null,
      'iron.disk.rate': null,
      'proc.width': null,
      'proc.depth': null,
    });
  });

  // a disk key fences a skill in its dir, so no layer but its own may give one
  test.each(MECH_BUDGET_KEYS_LISTED)('a maximum alone, for %s', (key) => {
    const limits = getLimits({ repo: asLayers({ maximum: asBudget(VALUES) }) });
    expect(limits[key]).toEqual(
      MECH_BUDGET_KEYS[key].givenBy === 'any-layer'
        ? { value: VALUES[key], from: 'repo.per.maximum' }
        : null,
    );
  });

  test('a disk key of a skill is lowered by a maximum and by a trigg', () => {
    const skill = asBudget({ 'iron.disk.size': 'GiB 8' });
    const maximum = asBudget({ 'iron.disk.size': 'GiB 5' });
    const limit = asBudget({ 'iron.disk.size': 'GiB 2' });
    const repo = asLayers({ maximum });
    expect(getLimits({ skill, repo })['iron.disk.size']).toEqual({
      value: 'GiB 5',
      from: 'repo.per.maximum',
    });
    expect(getLimits({ skill, repo, limit })['iron.disk.size']).toEqual({
      value: 'GiB 2',
      from: 'repo.trigg',
    });
  });
});
