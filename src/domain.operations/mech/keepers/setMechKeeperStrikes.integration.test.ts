import { addDuration, now, subDuration } from 'iso-time';
import { given, then, when } from 'test-fns';

import {
  genSampleMechKeeperBox,
  TESTDB,
} from '@src/.test/infra/genSampleMechKeeperBox';
import { getUntilSo } from '@src/.test/infra/getUntilSo';
import { daoMechBudgetStrikes } from '@src/access/daos/daoMechBudgetStrikes';
import { daoMechKeeperBox } from '@src/access/daos/daoMechKeeperBox';
import { daoMechLedger } from '@src/access/daos/daoMechLedger';
import { daoMechNotice } from '@src/access/daos/daoMechNotice';
import { daoMechQuarantineOrder } from '@src/access/daos/daoMechQuarantineOrder';
import type { MechLedgerRecord } from '@src/domain.objects/mech/MechLedgerRecord';
import { delAllMechQuarantineOrders } from '@src/domain.operations/mech/quarantine/delAllMechQuarantineOrders';
import { getAllMechQuarantineOrdersPicked } from '@src/domain.operations/mech/quarantine/getAllMechQuarantineOrdersPicked';
import { setMechQuarantineOrder } from '@src/domain.operations/mech/quarantine/setMechQuarantineOrder';
import { getOneCgroupOoms } from '@src/infra/cgroup/getOneCgroupOoms';
import { getOneCgroupText } from '@src/infra/cgroup/getOneCgroupText';
import { isCgroupPopulated } from '@src/infra/cgroup/isCgroupPopulated';
import { getAllJournalOomKills } from '@src/infra/systemd/getAllJournalOomKills';
import { isSystemdUnitMasked } from '@src/infra/systemd/isSystemdUnitMasked';

import { existsSync } from 'node:fs';
import { setMechKeeperBoxOpen } from './setMechKeeperBoxOpen';
import { setMechKeeperBoxShut } from './setMechKeeperBoxShut';
import { setMechKeeperStrikes } from './setMechKeeperStrikes';

// systemd reads all of this person's units at each reload, a second or more where there are many
jest.setTimeout(120_000);

const HOOK = 'hook://brain.onStop';
const HOG = 'tail /dev/zero';

describe('setMechKeeperStrikes', () => {
  const sample = genSampleMechKeeperBox({
    slug: 'keeper-strikes',
    budget: { ram: 'MiB 32', depth: 'TASK 8' },
  });
  beforeAll(() => sample.setup());
  afterAll(() => sample.teardown());

  const reach = { skill: TESTDB, trigg: HOOK, clone: null };
  const look = () =>
    setMechKeeperStrikes({ skill: TESTDB, now: now() }, sample.get().context);
  const getAllStrikes = () => {
    const { tree } = sample.get().context.tree;
    return daoMechBudgetStrikes.get({ tree, reach });
  };
  const getAllRecords = async (): Promise<MechLedgerRecord[]> => {
    const { tree, tree8 } = sample.get().context.tree;
    const all: MechLedgerRecord[] = [];
    await daoMechLedger.get.all(
      {
        since: subDuration(now(), 'P1D'),
        until: addDuration(now(), 'P1D'),
        scope: { kind: 'tree', tree, tree8 },
      },
      (record) => all.push(record),
    );
    return all;
  };
  const isMasked = (): boolean =>
    isSystemdUnitMasked({ unit: sample.get().box.slice });

  given('[case1] a keeper that was never started', () => {
    when('[t0] its box is read', () => {
      then('there is naught to strike for, and none to end', async () => {
        expect(await look()).toEqual({
          box: 'as-it-was',
          breaches: [],
          unkept: [],
          faults: [],
        });
      });
    });
    when('[t1] a skill that is no keeper is asked for', () => {
      then('it has no box', async () => {
        expect(
          await setMechKeeperStrikes(
            {
              skill: 'skill://repo=.this/role=any/skill=say.hello',
              now: now(),
            },
            sample.get().context,
          ),
        ).toEqual(null);
      });
    });
  });

  given('[case2] a server that a hook left up, past its ram', () => {
    when('[t0] the kernel ends a process of it, and someone comes by', () => {
      then(
        'one strike, on the hook that filled the box, with a record; the rest stays up',
        async () => {
          await sample.make();
          sample.note(HOOK);
          await sample.start('kept', 'sleep 300');
          await sample.start('leak', HOG);
          await getUntilSo(
            () =>
              (getOneCgroupOoms({ node: sample.nodeOf() })?.killed ?? 0) > 0,
          );

          const settled = await look();
          expect(settled).toMatchObject({ box: 'as-it-was', unkept: [] });
          expect(settled?.breaches).toHaveLength(1);
          const strikes = getAllStrikes();
          expect(strikes).toHaveLength(1);
          expect(strikes[0]).toMatchObject({
            kind: 'box',
            key: 'iron.ram.size',
            limit: { value: 'MiB 32', from: 'skill' },
            record: settled?.breaches[0]?.slug,
          });

          // with another process up in there the journal has no line yet, so it goes by the kernel's count
          expect(settled?.breaches[0]?.slug).toMatch(/\.ram\.1$/);
          expect(isCgroupPopulated({ node: sample.nodeOf('kept') })).toEqual(
            true,
          );
          const [record] = (await getAllRecords()).filter(
            (one) => one.kind === 'keeper-stop',
          );
          expect(record).toMatchObject({
            kind: 'keeper-stop',
            slug: strikes[0]?.record,
            invoked: { skill: TESTDB, trigg: HOOK },
            strike: { key: 'iron.ram.size', killed: 'TASK 1' },
          });
        },
      );
      then('a second look finds no more', async () => {
        expect((await look())?.breaches).toEqual([]);
        expect(getAllStrikes()).toHaveLength(1);
      });
      then('the next stop is left a note of it', () => {
        const { tree, dir } = sample.get().context.tree;
        expect(
          daoMechNotice.get
            .all({ place: { tree, runtime: dir } })
            .flatMap(({ notice }) => [notice.kind]),
        ).toEqual(['struck']);
      });
    });
  });

  given('[case3] the same box, past its depth', () => {
    when('[t0] someone comes by', () => {
      then(
        'a strike, all in it ended, and it may be filled again',
        async () => {
          await sample.start(
            'fork',
            'for i in 1 2 3 4 5 6 7 8 9 10 11 12; do sleep 300 & done 2>/dev/null; wait',
          );
          await getUntilSo(
            () =>
              Number(
                getOneCgroupText({ node: sample.nodeOf(), file: 'pids.peak' }),
              ) >= 9,
          );
          const settled = await look();
          expect(settled).toMatchObject({ box: 'reopened', faults: [] });
          expect(getAllStrikes()).toHaveLength(2);
          expect(getAllStrikes().at(-1)).toMatchObject({
            key: 'proc.depth',
            used: 'TASK 9',
            limit: { value: 'TASK 8', from: 'skill' },
          });
          expect(existsSync(sample.nodeOf())).toEqual(false);
          expect(isMasked()).toEqual(false);
        },
      );
    });
  });

  given('[case4] its third strike', () => {
    when('[t0] it is read', () => {
      then('the marker is there, and the box is shut for good', async () => {
        const unit = sample.get().box.slice;
        const countTold = (): number =>
          getAllJournalOomKills({ unit, most: 99 }).length;
        const toldBefore = countTold();
        await sample.make();
        sample.note(HOOK);
        await sample.start('leak', HOG);
        await getUntilSo(
          () => (getOneCgroupOoms({ node: sample.nodeOf() })?.killed ?? 0) > 0,
        );

        // it was all there was in the box, so the journal tells when; on a full host, a while later
        await getUntilSo(() => countTold() > toldBefore);
        const settled = await look();
        expect(settled).toMatchObject({ box: 'shut', faults: [] });
        expect(settled?.breaches[0]?.slug).toMatch(/\.ram\.\d{4}-\d\d-\d\dT/);
        const { tree } = sample.get().context.tree;
        expect(
          daoMechQuarantineOrder.get.one({
            place: { kind: 'tree', tree },
            reach,
          }),
        ).not.toEqual(null);
        expect(existsSync(sample.nodeOf())).toEqual(false);
        expect(isMasked()).toEqual(true);
        expect(
          (await getAllRecords()).filter((one) => one.kind === 'quarantine'),
        ).toHaveLength(1);
      });
      then('systemd starts it for no one', () => {
        expect(() =>
          sample.systemd.ask(['start', sample.get().box.slice]),
        ).toThrow();
      });
      then('a second look leaves it so', async () => {
        expect(await look()).toMatchObject({ box: 'as-it-was', breaches: [] });
        expect(isMasked()).toEqual(true);
      });
    });
    when('[t1] it is opened with its marker there, then that is lifted', () => {
      then('it stays shut, and then may be filled again', async () => {
        const { context } = sample.get();
        const open = () => setMechKeeperBoxOpen({ skill: TESTDB }, context);
        expect(await open()).toEqual({ box: 'as-it-was' });
        expect(isMasked()).toEqual(true);

        const { picked } = getAllMechQuarantineOrdersPicked(
          { pick: reach, among: 'tree' },
          context,
        );
        const { lifted, faults } = await delAllMechQuarantineOrders({
          found: picked,
          by: { actor: null, clone: null },
          now: now(),
        });
        expect(lifted).toHaveLength(1);
        expect(faults).toEqual([]);
        expect(isMasked()).toEqual(false);
        expect(await open()).toEqual({ box: 'as-it-was' });
      });
    });
  });

  given('[case5] a call filled it, and that trigg isn’t quarantined', () => {
    when('[t0] it is read, then shut by hand', () => {
      then('it is left alone first, and all in it ends then', async () => {
        await sample.make();
        sample.note('call');
        const kept = await sample.start('kept', 'sleep 300');
        expect(await look()).toMatchObject({ box: 'as-it-was' });
        expect(kept.exitCode ?? kept.signalCode).toEqual(null);

        const shut = await setMechKeeperBoxShut(
          { skill: TESTDB, now: now() },
          sample.get().context,
        );
        expect(shut).toMatchObject({ box: 'shut', breaches: [], faults: [] });
        expect(existsSync(sample.nodeOf())).toEqual(false);
        expect(isMasked()).toEqual(true);
      });
    });
  });

  given('[case6] a quarantine by hand, of the trigg that filled it', () => {
    when('[t0] it is set, twice', () => {
      then('the first shuts the box, with no strike', async () => {
        const { context } = sample.get();
        await setMechKeeperBoxOpen({ skill: TESTDB }, context);
        await sample.make();
        sample.note('call');
        await sample.start('kept', 'sleep 300');
        const { tree } = context.tree;
        const set = () =>
          setMechQuarantineOrder(
            {
              // by its trigg alone, so whoever asks knows of no keeper in it
              reach: { skill: null, trigg: 'call', clone: null },
              scope: 'tree',
              reason: 'its port is taken',
              by: { actor: null, clone: null },
              now: now(),
            },
            context,
          );
        expect((await set()).keepers).toEqual({
          changed: [{ tree, skill: TESTDB, slice: sample.get().box.slice }],
          faults: [],
        });
        expect(existsSync(sample.nodeOf())).toEqual(false);
        expect(isMasked()).toEqual(true);
        expect((await set()).keepers).toEqual({ changed: [], faults: [] });
        expect(await look()).toMatchObject({ box: 'as-it-was', breaches: [] });
        expect(
          daoMechBudgetStrikes.get({
            tree,
            reach: { ...reach, trigg: 'call' },
          }),
        ).toEqual([]);
        expect(daoMechKeeperBox.get({ tree, skill: TESTDB })?.trigg).toEqual(
          'call',
        );
      });
    });
  });
});
