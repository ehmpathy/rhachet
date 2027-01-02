import { MechBudget } from '@src/domain.objects/mech/MechBudget';
import type { IsoQuant } from '@src/infra/quant/IsoQuant';

import { asMechBudgetsText } from './asMechBudgetsText';
import { asMechNodesOfTree } from './asMechNodesOfTree';
import { asMechSlicesOfBudgetsText } from './asMechSlicesOfBudgetsText';
import type { MechBudgetLimits } from './getOneMechBudgetForInvocation';

const ref = { repo: 'surf-school', role: 'sea-guard' };
const plain = { repo: '.this', role: 'any' };
const skill = 'skill://repo=surf-school/role=sea-guard/skill=use.testdb';
const limits: MechBudgetLimits = {
  'time.wall': { value: 'PT30S', from: 'skill' },
  'time.cpu': null,
  'iron.cpu.rate': { value: 'CORE 0.25', from: 'role.per.maximum' },
  'iron.ram.size': { value: 'GiB 1', from: 'skill' },
  'iron.disk.size': null,
  'iron.disk.rate': null,
  'proc.width': null,
  'proc.depth': { value: 'TASK 256', from: 'repo.per.default' },
};

const genSum = (limits: {
  ram: IsoQuant<'B'> | null;
  rate: IsoQuant<'CORE'> | null;
}): MechBudget =>
  new MechBudget({
    time: { wall: null, cpu: null },
    iron: {
      cpu: { rate: limits.rate },
      ram: { size: limits.ram },
      disk: { size: null, rate: null },
    },
    proc: { width: null, depth: null },
    reason: null,
  });

const genText = (keepers: string[]): string =>
  asMechBudgetsText({
    rhachet: '1.0.0',
    tree: '0a1b2c3d',
    sources: [],
    chosen: [],
    bans: [],
    sums: [
      { ref: null, budget: genSum({ ram: 'GiB 8', rate: null }) },
      { ref, budget: genSum({ ram: null, rate: 'CORE 2' }) },
      { ref: plain, budget: genSum({ ram: 'GiB 3', rate: null }) },
    ],
    nodes: asMechNodesOfTree({
      tree: '0a1b2c3d',
      roles: [
        { ref: plain, keepers: [] },
        { ref, keepers },
      ],
    }),
    boxes: Array.from(keepers, (address) => ({ address, limits })),
    faults: [],
  });

describe('asMechSlicesOfBudgetsText', () => {
  test('a keeper: its box, and the sums above it, each by its slice and its limits', () => {
    const { boxes, sums } = asMechSlicesOfBudgetsText({
      text: genText([skill]),
    });
    const [box] = boxes;
    expect(boxes).toHaveLength(1);
    expect(box?.skill).toEqual(skill);
    expect(box?.limits).toEqual({
      'iron.ram.size': { value: 'GiB 1', from: 'skill' },
      'iron.cpu.rate': { value: 'CORE 0.25', from: 'role.per.maximum' },
      'proc.depth': { value: 'TASK 256', from: 'repo.per.default' },
    });

    // the paths are pinned by their form, since a slug is in them by a hash of eight hex
    const repoNode = 'rhachet.slice/rhachet-0a1b2c3d.slice';
    expect(box?.sums.repo).toEqual(repoNode);
    expect(box?.sums.role).toMatch(
      new RegExp(`^${repoNode}/rhachet-0a1b2c3d-[0-9a-f]{8}\\.slice$`),
    );
    expect(box?.slice).toMatch(
      /^rhachet-0a1b2c3d-[0-9a-f]{8}-[0-9a-f]{8}\.slice$/,
    );
    expect(box?.node).toEqual(`${box?.sums.role}/${box?.slice}`);

    // the role with no keeper is a plain dir, so no slice
    expect(sums).toEqual([
      {
        owner: '*',
        slice: 'rhachet-0a1b2c3d.slice',
        node: repoNode,
        limits: { 'iron.ram.size': 'GiB 8' },
      },
      {
        owner: 'repo=surf-school/role=sea-guard',
        slice: expect.stringMatching(/^rhachet-0a1b2c3d-[0-9a-f]{8}\.slice$/),
        node: box?.sums.role,
        limits: { 'iron.cpu.rate': 'CORE 2' },
      },
    ]);
  });

  test('no keeper: no slice at all', () => {
    expect(asMechSlicesOfBudgetsText({ text: genText([]) })).toEqual({
      boxes: [],
      sums: [],
    });
  });

  test('a file of another form, and none: naught is guessed', () => {
    const text = genText([skill]).replace(/^v\t1\t/, 'v\t9\t');
    for (const one of [text, ''])
      expect(asMechSlicesOfBudgetsText({ text: one })).toEqual({
        boxes: [],
        sums: [],
      });
  });
});
