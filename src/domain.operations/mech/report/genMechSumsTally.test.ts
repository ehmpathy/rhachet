import { asIsoTimeStamp } from 'iso-time';

import { genSampleMechBoxUse } from '@src/.test/assets/genSampleMechBoxUse';
import { genSampleMechRecord } from '@src/.test/assets/genSampleMechRecord';
import type {
  MechInvocationReport,
  MechSumUse,
} from '@src/domain.objects/mech/MechInvocationRecord';
import type { MechLedgerRecord } from '@src/domain.objects/mech/MechLedgerRecord';
import type { MechScope } from '@src/domain.objects/mech/MechScope';
import type { MechSumOwner } from '@src/domain.objects/mech/MechSumOwner';
import type { IsoQuant } from '@src/infra/quant/IsoQuant';

import { genMechSumsTally } from './genMechSumsTally';

const ON_SECOND = asIsoTimeStamp('2026-12-29T14:01:00.000Z');
const ON_HALF = asIsoTimeStamp('2026-12-29T14:01:00.500Z');
const HERE = { kind: 'tree', tree: '/a/tree', tree8: '0a1b2c3d' } as const;
const SURFER: MechSumOwner = {
  kind: 'role',
  role: { repo: 'surfschool', role: 'surfer' },
};
const DIVER: MechSumOwner = {
  kind: 'role',
  role: { repo: 'reef', role: 'diver' },
};

const asSums = (input: {
  now: IsoQuant<'B'>;
  max: IsoQuant<'B'> | null;
  node?: string;
  tree8?: string;
}): NonNullable<MechInvocationReport['around']['sums']> => {
  const asUse = (of: string): MechSumUse => ({
    of,
    node: input.node ?? 'b007.1',
    iron: {
      cpu: { rate: 'CORE 0.5' },
      ram: { size: { now: input.now, max: input.max } },
    },
    proc: { width: 'TASK 2' },
  });
  return {
    tree8: input.tree8 ?? HERE.tree8,
    role: asUse('surfschool.surfer'),
    repo: asUse('*'),
  };
};

const getNear = (input: {
  records: MechLedgerRecord[];
  owner?: MechSumOwner;
  scope?: MechScope;
}) => {
  const tally = genMechSumsTally({ scope: input.scope ?? HERE });
  for (const record of input.records) tally.add(record);
  const near = tally.near({
    owner: input.owner ?? SURFER,
    values: { 'iron.ram.size': 'GiB 4' },
    skillsWithDisk: ['skill://repo=reef/role=diver/skill=bundle'],
  });
  return Object.fromEntries(near.flatMap((one) => [[one.key, one]]));
};

describe('genMechSumsTally', () => {
  test('the kernel’s own figure of the node, beside the sum', () => {
    const near = getNear({
      records: [
        genSampleMechRecord({
          at: '14:00',
          sums: asSums({ now: 'GiB 1', max: 'GiB 3' }),
        }),
        genSampleMechRecord({
          at: '14:01',
          sums: asSums({ now: 'GiB 2', max: 'GiB 3' }),
        }),
      ],
    });
    expect(near['iron.ram.size']).toEqual({
      key: 'iron.ram.size',
      budget: 'GiB 4',
      max: { seen: 'GiB 2', neverPast: 'GiB 3' },
      sure: 'exact',
      counts: { what: 'node' },
    });
    expect(near['iron.cpu.rate']).toMatchObject({
      budget: null,
      max: { seen: 'CORE 0.5' },
      sure: 'least',
    });
    expect(near['proc.width']).toMatchObject({ max: { seen: 'TASK 2' } });
  });

  test('a key that no one had a figure of is there, with none', () => {
    const near = getNear({ records: [] });
    expect(Object.keys(near)).toEqual([
      'iron.cpu.rate',
      'iron.ram.size',
      'iron.disk.size',
      'iron.disk.rate',
      'proc.width',
    ]);
    for (const one of Object.values(near)) expect(one.max).toEqual(null);
  });

  test('🔴 a node has the figure of its own worktree, whoever’s record has it', () => {
    const ofPeer = genSampleMechRecord({
      at: '14:00',
      tree: '/a/peer',
      sums: asSums({ now: 'GiB 2', max: null }),
    });
    const ofUsInPeer = genSampleMechRecord({
      at: '14:01',
      sums: asSums({ now: 'GiB 9', max: null, tree8: 'ffffffff' }),
    });
    const near = getNear({ records: [ofPeer, ofUsInPeer] });
    expect(near['iron.ram.size']?.max?.seen).toEqual('GiB 2');
  });

  test('two worktrees at once: the higher, never a blend', () => {
    const near = getNear({
      scope: { kind: 'grove' },
      records: [
        genSampleMechRecord({
          at: '14:00',
          sums: asSums({ now: 'GiB 2', max: 'GiB 2' }),
        }),
        genSampleMechRecord({
          at: '14:01',
          sums: asSums({ now: 'GiB 3', max: 'GiB 3', tree8: 'ffffffff' }),
        }),
      ],
    });
    expect(near['iron.ram.size']?.max).toEqual({
      seen: 'GiB 3',
      neverPast: null,
    });
  });

  test('🔴 what a skill of a peer role wrote is in its own role’s figure alone', () => {
    const bundler = genSampleMechRecord({
      at: '14:00',
      invoked: {
        skill: 'skill://repo=reef/role=diver/skill=bundle',
        trigg: 'call',
      },
      sums: asSums({ now: 'GiB 1', max: null }),
      disk: { size: 'GiB 6', rate: 'MiB/s 5' },
      diskSums: {
        role: { size: 'GiB 7', rate: 'MiB/s 5' },
        repo: { size: 'GiB 8', rate: 'MiB/s 5' },
      },
    });
    const surfer = getNear({ records: [bundler] });
    expect(surfer['iron.ram.size']?.max?.seen).toEqual('GiB 1');
    expect(surfer['iron.disk.size']).toMatchObject({
      max: null,
      counts: { what: 'dirs', skills: [] },
    });
    const diver = getNear({ records: [bundler], owner: DIVER });
    expect(diver['iron.disk.size']?.counts).toEqual({
      what: 'dirs',
      skills: [bundler.invoked.skill],
    });
    expect(diver['iron.ram.size']?.max).toEqual(null);
    expect(diver['iron.disk.size']?.max?.seen).toEqual('GiB 7');
    const repo = getNear({ records: [bundler], owner: { kind: 'repo' } });
    expect(repo['iron.disk.size']?.max?.seen).toEqual('GiB 8');
  });

  test('what is on the disk: the last word of each dir, whichever record is read first', () => {
    const asRecord = (at: string, tree: string, size: IsoQuant<'B'>) => {
      const use = { size, rate: 'MiB/s 1' } as const;
      const diskSums = { role: use, repo: use };
      return genSampleMechRecord({ at, tree, disk: use, diskSums });
    };
    const tally = genMechSumsTally({ scope: { kind: 'grove' } });
    for (const record of [
      asRecord('14:01', '/a/tree', 'MiB 2'),
      asRecord('14:00', '/a/tree', 'MiB 90'),
      asRecord('14:00', '/a/peer', 'MiB 5'),
      genSampleMechRecord({ at: '14:03' }),

      // half a second on, in the same second: as text, it would be ahead of the one on the second
      { ...asRecord('14:01', '/a/peer', 'MiB 50'), occurredAt: ON_SECOND },
      { ...asRecord('14:01', '/a/peer', 'MiB 5'), occurredAt: ON_HALF },
    ])
      tally.add(record);
    const skill = 'skill://repo=surfschool/role=surfer/skill=wax.board';
    const dirs = [{ skill, bytes: 7 * 1024 ** 2 }];
    expect(tally.filled()).toEqual([
      { owner: { kind: 'repo' }, ran: [], keptUp: [], dirs },
      { owner: SURFER, ran: [], keptUp: [], dirs },
    ]);
  });

  test('🔴 a server that grew after the last invocation is in the figure of its sum', () => {
    const tally = genMechSumsTally({ scope: HERE });
    const sums = asSums({ now: 'GiB 1', max: 'GiB 1' });
    tally.add(genSampleMechRecord({ at: '14:00', sums }));
    const ram = { now: 'GiB 2', max: 'GiB 3' } as const;
    const { tree8 } = HERE;
    tally.addSumNow({ owner: SURFER, tree8, node: 'b007.1', ram });
    const near = tally.near({ owner: SURFER, values: {}, skillsWithDisk: [] });
    expect(near.find(({ key }) => key === 'iron.ram.size')?.max).toEqual({
      seen: 'GiB 3',
      neverPast: null,
    });
  });

  test('🔴 who fills it now: each keeper that is up, in its role’s sum and the repo’s', () => {
    const tally = genMechSumsTally({ scope: HERE });
    const asLook = (now: IsoQuant<'B'>, depth: IsoQuant<'TASK'>) => ({
      observedAt: genSampleMechRecord({ at: '14:00' }).observedAt,
      box: genSampleMechBoxUse({
        time: { cpu: null },
        iron: { ram: { size: { now, max: now, cache: null } } },
        proc: { depth: { now: depth, max: depth } },
      }),
    });
    const skill = 'skill://repo=surfschool/role=surfer/skill=wax.board';
    tally.addBoxNow({ skill, look: asLook('MiB 880', 'TASK 9') });
    tally.addBoxNow({
      skill: 'skill://repo=surfschool/role=surfer/skill=tide',
      look: asLook('B 0', 'TASK 0'),
    });
    const keptUp = [{ skill, ram: 880 * 1024 ** 2 }];
    expect(tally.filled()).toEqual([
      { owner: { kind: 'repo' }, ran: [], keptUp, dirs: [] },
      { owner: SURFER, ran: [], keptUp, dirs: [] },
    ]);
  });

  test('who filled it: each skill in the node, the most ram first', () => {
    const tally = genMechSumsTally({ scope: HERE });
    const sums = asSums({ now: 'GiB 1', max: null });
    const skill = 'skill://repo=reef/role=diver/skill=bundle';
    for (const record of [
      genSampleMechRecord({ at: '14:00', sums }),
      genSampleMechRecord({ at: '14:01', sums, ram: { max: 'MiB 60' } }),
      genSampleMechRecord({
        at: '14:02',
        sums,
        ram: { max: 'MiB 900' },
        invoked: { skill, trigg: 'call' },
      }),
    ])
      tally.add(record);
    const ran = [
      { skill, count: 1, ram: 900 * 1024 ** 2 },
      {
        skill: 'skill://repo=surfschool/role=surfer/skill=wax.board',
        count: 2,
        ram: 60 * 1024 ** 2,
      },
    ];
    expect(tally.filled()).toEqual([
      { owner: { kind: 'repo' }, ran, keptUp: [], dirs: [] },
      { owner: SURFER, ran, keptUp: [], dirs: [] },
    ]);
  });
});
