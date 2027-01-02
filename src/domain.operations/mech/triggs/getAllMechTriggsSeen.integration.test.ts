import { asIsoTimeStamp } from 'iso-time';
import { genTempDir, given, then, when } from 'test-fns';

import { genSampleMechRecord } from '@src/.test/assets/genSampleMechRecord';
import { daoMechLedger } from '@src/access/daos/daoMechLedger';

import { getAllMechTriggsSeen } from './getAllMechTriggsSeen';
import type { RoleTriggFound } from './getAllRoleTriggsOfRepo';

const SKILL = 'skill://repo=surfschool/role=surfer/skill=wax.board';
const CRON = 'cron://PT1H';
const TREE = { tree: '/a/tree', tree8: '0a0a0a0a' };
const INVOKE = 'rhx wax.board';
const DECLARED: RoleTriggFound = {
  trigg: CRON,
  kind: 'cron',
  role: { repo: 'surfschool', role: 'surfer' },
  invoke: INVOKE,
  filter: null,
  skill: SKILL,
  lack: null,
  carrier: 'tree',
};

describe('getAllMechTriggsSeen', () => {
  const homeWas = process.env.HOME;
  beforeAll(() => {
    process.env.HOME = genTempDir({ slug: 'triggs-seen-home' });
  });
  afterAll(() => {
    process.env.HOME = homeWas;
  });
  const now = asIsoTimeStamp('2026-12-29T15:00:00Z');
  const ask = (input: { address: string; triggs?: RoleTriggFound[] }) =>
    getAllMechTriggsSeen(
      {
        address: input.address,
        triggs: input.triggs ?? [DECLARED],
        since: asIsoTimeStamp('2026-12-29T00:00:00Z'),
        now,
      },
      { tree: { ...TREE, dir: null } },
    );

  given('[case1] a skill that ran twice on one cron, within one second', () => {
    beforeAll(() => {
      // the later one is on record first, as one that ran on past the other's end would not be
      for (const [slug, occurredAt] of [
        ['of-half', '2026-12-29T14:00:00.500Z'],
        ['of-whole', '2026-12-29T14:00:00Z'],
      ] as const)
        daoMechLedger.append({
          record: {
            ...genSampleMechRecord({
              at: '14:00',
              slug,
              invoked: {
                skill: SKILL,
                trigg: CRON,
                invoke: INVOKE,
                trigg8: '5c1f09aa',
              },
            }),
            occurredAt: asIsoTimeStamp(occurredAt),
          },
          now,
        });
    });

    when('[t0] its cron is asked for', () => {
      then('the last is the later by the moment, not by its text', async () => {
        const seen = await ask({ address: CRON });
        expect(seen).toHaveLength(1);
        expect(seen[0]?.kind).toEqual('declared');
        expect(seen[0]?.last?.slug).toEqual('of-half');
      });
    });

    when('[t1] the skill is asked for', () => {
      then('a call by hand is told of too, with none yet', async () => {
        const seen = await ask({ address: SKILL });
        expect(
          seen.flatMap(({ kind, last }) => [[kind, last?.slug ?? null]]),
        ).toEqual([
          ['declared', 'of-half'],
          ['by-hand', null],
        ]);
      });
    });

    when('[t2] no role declares it any more', () => {
      then('what ran is still told of, as gone', async () => {
        const seen = await ask({ address: CRON, triggs: [] });
        expect(
          seen.flatMap(({ kind, last }) => [[kind, last?.slug ?? null]]),
        ).toEqual([['gone', 'of-half']]);
      });
    });

    when('[t3] another address is asked for', () => {
      then('there is naught', async () => {
        expect(await ask({ address: 'cron://PT5M' })).toEqual([]);
      });
    });
  });
});
