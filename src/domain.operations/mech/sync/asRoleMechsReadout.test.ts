import { MalfunctionError } from 'helpful-errors';
import { asIsoTimeStamp } from 'iso-time';

import {
  genSampleMechTriggDeclared,
  genSampleMechTriggInstalled,
} from '@src/.test/assets/genSampleMechTriggs';
import { asClockTimesMasked } from '@src/.test/infra/asClockTimesMasked';
import type { MechTriggDeclared } from '@src/domain.objects/mech/MechTriggDeclared';
import type { MechUnitsSynced } from '@src/domain.operations/mech/triggs/units/syncMechUnits';

import { asRoleMechsReadout } from './asRoleMechsReadout';
import type { RoleMechsSynced } from './syncRoleMechs';

const SKILL = 'skill://repo=.this/role=any/skill=git.repo.bundle';
const cron: MechTriggDeclared = {
  ...genSampleMechTriggDeclared({}),
  ...{ trigg: 'cron://PT1H', kind: 'cron', skill: SKILL, filter: null },
};
const sock = genSampleMechTriggDeclared({ filter: 'review' });
const ofCron = genSampleMechTriggInstalled({ of: cron });
const ofSock = genSampleMechTriggInstalled({ of: sock });

const units = (of: Partial<MechUnitsSynced>): MechUnitsSynced => ({
  ...{ steps: [], reach: 'always', lack: null, unheard: [] },
  ...of,
});
const genSynced = (of: Partial<RoleMechsSynced>): RoleMechsSynced => ({
  kinds: { named: null, leftOut: [], hooks: 'kept' },
  git: null,
  faults: [],
  choices: null,
  walled: [],
  units: units({}),
  boxes: { changed: [], faults: [] },
  boxesOfGone: { gone: [], left: [], spared: [] },
  lifted: [],
  unitsOfGone: { gone: [], lack: null },
  treesOfGone: { gone: [], left: [], unread: null },
  broke: [],
  ...of,
});

const CASES: { description: string; of: Partial<RoleMechsSynced> }[] = [
  {
    description: 'a cron and a sock, both new, on a box with no linger',
    of: {
      units: units({
        reach: 'login',
        steps: [
          { word: 'add', declared: cron, carrier: 'tree' },
          { word: 'add', declared: sock, carrier: 'tree' },
        ],
      }),
    },
  },
  {
    description: 'one as it was, one with an edited call, one taken out',
    of: {
      units: units({
        steps: [
          { word: 'stay', installed: ofCron, sight: { word: 'seen' } },
          {
            word: 'rewrite',
            installed: ofSock,
            next: ofSock,
            anew: ['filter', 'call'],
          },
          {
            word: 'go',
            installed: { ...ofCron, trigg: 'cron://PT3H' },
            sight: { word: 'unseen', cause: 'absent' },
          },
        ],
        unheard: ['sock://github.events'],
      }),
    },
  },
  {
    description: 'amid a rebase that has one not installed yet',
    of: {
      git: 'rebase',
      units: units({ steps: [{ word: 'wait', declared: cron }] }),
    },
  },
  {
    description: 'amid a merge that has a cron and a keeper out of view',
    of: {
      git: 'merge',
      units: units({
        steps: [
          {
            ...{ word: 'stay', installed: ofCron },
            sight: { word: 'unseen', cause: 'absent' },
          },
          { word: 'stay', installed: ofSock, sight: { word: 'seen' } },
        ],
      }),
      boxesOfGone: {
        ...{ gone: [], left: [] },
        spared: [{ tree: '/tree', slice: 'a.slice' }],
      },
    },
  },
  {
    description: 'crons just left out',
    of: {
      kinds: { named: null, leftOut: ['cron'], hooks: 'kept' },
      units: units({
        steps: [
          { word: 'go', installed: ofCron, sight: { word: 'uncarried' } },
        ],
      }),
    },
  },
  {
    description: 'crons left out before, and hooks asked out now',
    of: {
      kinds: {
        named: null,
        leftOut: ['cron'],
        hooks: 'kept-though-asked-out',
      },
    },
  },
  {
    description: 'hooks alone, by --mechs hooks',
    of: { kinds: { named: [], leftOut: [], hooks: 'kept' } },
  },
  {
    description: 'a box with no systemd, by --mechs crons',
    of: {
      kinds: { named: ['cron'], leftOut: [], hooks: 'kept' },
      units: units({
        reach: 'none',
        lack: 'Failed to connect to bus',
        steps: [{ word: 'add', declared: cron, carrier: 'tree' }],
      }),
    },
  },
  {
    description: 'systemd past its wait',
    of: {
      units: units({
        lack: 'systemctl --user daemon-reload took more than PT10S',
        steps: [{ word: 'add', declared: cron, carrier: 'tree' }],
      }),
    },
  },
  {
    description: 'keepers that are gone, and one an engine still has',
    of: {
      boxes: {
        changed: [{ tree: '/tree', skill: SKILL, slice: 'a.slice' }],
        faults: [],
      },
      boxesOfGone: {
        spared: [],
        gone: [{ tree: '/tree', slice: 'b.slice' }],
        left: [
          {
            ...{ tree: '/tree', slice: 'c.slice', why: 'kept', faults: [] },
            kept: [
              {
                ...{ box: null, noun: 'container', name: 'tides' },
                cure: 'docker rm -f tides',
              },
            ],
          },
        ],
      },
    },
  },
  {
    description: 'worktrees that are gone, and systemd refuses each step',
    of: {
      unitsOfGone: { gone: [], lack: 'systemd said no' },
      treesOfGone: {
        gone: [{ tree: '/tree/c', tree8: '5c1f09aa' }],
        left: [
          {
            ...{ tree: '/tree/a', tree8: '1f0c9a2e', why: 'fault' },
            cause: new MalfunctionError('systemd gave no answer in time', {
              asked: 'systemctl --user stop a.slice',
            }),
          },
          {
            ...{ tree: '/tree/b', tree8: '5b7d3c10', why: 'invocation' },
            cause: null,
          },
        ],
        unread: new MalfunctionError('systemd said no', {
          stderr: 'Failed to reload daemon',
        }),
      },
    },
  },
  {
    description: 'one that hung is over, and a younger one ends later',
    of: {
      walled: (['now', 'later'] as const).flatMap((over) => [
        {
          ...{ slug: 'a-1-2', skill: SKILL, trigg: 'cron://PT1H', over },
          wall: over === 'now' ? 'PT20M' : 'PT4H',
          time: {
            since: asIsoTimeStamp('2026-05-04T07:00:00Z'),
            age: 'PT11640S',
            ends: asIsoTimeStamp('2026-05-04T11:00:00Z'),
          },
        },
      ]),
    },
  },
  {
    description: 'a ban, a budget over all, and skills with none',
    of: {
      choices: {
        packages: 'reached',
        bans: [
          {
            ...{ trigg: 'cron://PT1H', reason: 'this box is on battery' },
            invokes: ['rhx git.repo.bundle'],
          },
        ],
        unbudgeted: [
          { role: { repo: '.this', role: 'any' }, skills: ['a', 'b'] },
          { role: { repo: '.this', role: 'b' }, skills: [...'abcd'] },
        ],
        cpuPastReach: [
          { skill: SKILL, trigg: '*', cpu: '5m', most: '3m' },
          { skill: SKILL, trigg: 'cron://PT1H', cpu: '1h', most: '3m' },
        ],
      },
    },
  },
  {
    description: 'one that a ban took away, beside one its role took out',
    of: {
      choices: {
        ...{ packages: 'unreached', unbudgeted: [], cpuPastReach: [] },
        bans: [
          {
            ...{ trigg: 'cron://PT1H', reason: 'this box is on battery' },
            invokes: ['rhachet run --skill="git.repo.bundle"'],
          },
        ],
      },
      units: units({
        steps: [SKILL, 'skill://repo=.this/role=any/skill=tide.log'].flatMap(
          (skill) => [
            {
              ...{ word: 'go', installed: { ...ofCron, skill } },
              sight: { word: 'unseen', cause: 'absent' },
            } as const,
          ],
        ),
      }),
    },
  },
  {
    description: 'a fault',
    of: {
      faults: [
        {
          answer: 'ignored',
          file: '.agent/repo=.this/role=any/mech.yml',
          line: 14,
          place: 'skills.git.repo.bundle.budget.time.wall',
          what: '20 has no unit, write PT20M',
          binds: 'it has no limit',
          owner: 'here',
        },
      ],
    },
  },
];

describe('asRoleMechsReadout', () => {
  test('naught to tell: no line', () => {
    expect(asRoleMechsReadout({ synced: genSynced({}) })).toEqual([]);
  });
  test('amid a rebase that hides naught: no line', () => {
    const synced = genSynced({ git: 'rebase' });
    expect(asRoleMechsReadout({ synced })).toEqual([]);
  });
  test('a gone worktree that was let be, as one is alive in it: no line', () => {
    const synced = genSynced({
      treesOfGone: {
        ...{ gone: [], unread: null },
        left: [
          { tree: '/tree', tree8: '1f0c9a2e', why: 'process', cause: null },
        ],
      },
    });
    expect(asRoleMechsReadout({ synced })).toEqual([]);
  });
  test('a ban is the reason of what it took away, and the role is not', () => {
    const { of } =
      CASES.find(({ description }) => description.includes('a ban took')) ?? {};
    const text = asRoleMechsReadout({ synced: genSynced(of ?? {}) }).join('\n');
    expect(text).toContain(
      'skill=git.repo.bundle · taken away, since .agent/budget.mech.yml forbids it here',
    );
    expect(text).toContain(
      'skill=tide.log · taken away, since its role declares it no more',
    );

    // its reason is below what it took, and it is not told a second time
    expect(text).toContain('reason = this box is on battery');
    expect(text).not.toContain('is forbidden here');
  });
  for (const { description, of } of CASES)
    test(description, () => {
      const lines = asRoleMechsReadout({ synced: genSynced(of) });
      expect(lines[0]).toEqual('🔧 init');
      expect(asClockTimesMasked(lines.join('\n'))).toMatchSnapshot();
    });
});
