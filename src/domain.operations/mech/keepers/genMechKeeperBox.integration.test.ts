import { now } from 'iso-time';
import { given, then, when } from 'test-fns';

import {
  genSampleMechKeeperBox,
  TESTDB,
} from '@src/.test/infra/genSampleMechKeeperBox';
import { getUntilSo } from '@src/.test/infra/getUntilSo';
import { daoMechBudgetStrikes } from '@src/access/daos/daoMechBudgetStrikes';
import { daoMechKeeperBox } from '@src/access/daos/daoMechKeeperBox';
import { setMechQuarantineOrder } from '@src/domain.operations/mech/quarantine/setMechQuarantineOrder';
import { getOneCgroupText } from '@src/infra/cgroup/getOneCgroupText';
import { setCgroupEnded } from '@src/infra/cgroup/setCgroupEnded';
import { isSystemdUnitMasked } from '@src/infra/systemd/isSystemdUnitMasked';

import { statSync } from 'node:fs';
import { genMechKeeperBox } from './genMechKeeperBox';
import { setMechKeeperBoxShut } from './setMechKeeperBoxShut';

// systemd reads all of this person's units at each reload, a second or more where there are many
jest.setTimeout(120_000);

const HOOK = 'hook://brain.onStop';

describe('genMechKeeperBox', () => {
  const sample = genSampleMechKeeperBox({
    slug: 'keeper-box',
    budget: { ram: 'MiB 64', depth: 'TASK 16' },
  });
  beforeAll(() => sample.setup());
  afterAll(() => sample.teardown());

  const start = (trigg: string) =>
    genMechKeeperBox(
      { skill: TESTDB, trigg, clone: null, now: now() },
      sample.get().context,
    );
  const getLine = () =>
    daoMechKeeperBox.get({
      tree: sample.get().context.tree.tree,
      skill: TESTDB,
    });
  const readCap = (file: string): string =>
    getOneCgroupText({ node: sample.nodeOf(), file }).trim();
  const isMasked = (): boolean =>
    isSystemdUnitMasked({ unit: sample.get().box.slice });
  const endAll = async (): Promise<void> => {
    setCgroupEnded({ node: sample.nodeOf('kept') });
    await getUntilSo(() =>
      getOneCgroupText({
        node: sample.nodeOf(),
        file: 'cgroup.events',
      }).includes('populated 0'),
    );
  };

  given('[case1] a keeper that was never started', () => {
    when('[t0] a skill that is no keeper asks', () => {
      then('it has no box', async () => {
        expect(
          await genMechKeeperBox(
            {
              skill: 'skill://repo=.this/role=any/skill=say.hello',
              trigg: 'call',
              clone: null,
              now: now(),
            },
            sample.get().context,
          ),
        ).toEqual(null);
      });
    });
    when('[t1] two of its invocations ask at once', () => {
      then(
        'there is one box, capped, and one of them on its line',
        async () => {
          const made = await Promise.all([start(HOOK), start('call')]);
          for (const one of made)
            expect(one).toMatchObject({ kind: 'open', unkept: [] });
          expect(readCap('memory.max')).toEqual(String(64 * 1024 * 1024));

          // one more than the budget, so that a fork past it is seen
          expect(readCap('pids.max')).toEqual('17');
          expect(getLine()?.node).toEqual(statSync(sample.nodeOf()).ino);
          expect([HOOK, 'call']).toContain(getLine()?.trigg);
        },
      );
    });
  });

  given('[case2] a box that a hook filled', () => {
    when('[t0] a call comes by while it is up', () => {
      then('the line stays the hook’s', async () => {
        await start(HOOK);
        await sample.start('kept', 'sleep 300');
        expect(await start('call')).toMatchObject({ kind: 'open' });
        expect(getLine()?.trigg).toEqual(HOOK);
      });
    });
    when('[t1] all in it is over, and a call comes by', () => {
      then('the line is the call’s', async () => {
        await endAll();
        await start('call');
        expect(getLine()?.trigg).toEqual('call');
      });
    });
  });

  given('[case3] its depth lowered below what it had already', () => {
    const forks =
      'for i in 1 2 3 4 5 6 7 8; do sleep 300 & done 2>/dev/null; wait';
    when('[t0] an invocation comes by while it is up', () => {
      then('it keeps the older cap, says so, and is not struck', async () => {
        await sample.start('kept', forks);
        await getUntilSo(() => Number(readCap('pids.peak')) >= 9);
        await sample.setBudget({ ram: 'MiB 64', depth: 'TASK 4' });
        expect(await start('call')).toMatchObject({
          kind: 'open',
          unkept: ['proc.depth'],
        });
        expect(readCap('pids.max')).toEqual('17');
        expect(
          daoMechBudgetStrikes.get({
            tree: sample.get().context.tree.tree,
            reach: { skill: TESTDB, trigg: 'call', clone: null },
          }),
        ).toEqual([]);
      });
    });
    when('[t1] all in it is over', () => {
      then('the next one has the new cap', async () => {
        await endAll();
        expect(await start('call')).toMatchObject({ kind: 'open', unkept: [] });
        expect(readCap('pids.max')).toEqual('5');
        expect(Number(readCap('pids.peak'))).toBeLessThan(5);
        expect(getLine()?.node).toEqual(statSync(sample.nodeOf()).ino);
      });
    });
  });

  given('[case4] a box that was shut by hand', () => {
    when('[t0] an invocation comes by', () => {
      then('it opens the box, and is in it', async () => {
        await setMechKeeperBoxShut(
          { skill: TESTDB, now: now() },
          sample.get().context,
        );
        expect(isMasked()).toEqual(true);
        expect(await start('call')).toMatchObject({ kind: 'open', unkept: [] });
        expect(isMasked()).toEqual(false);
        expect(readCap('pids.max')).toEqual('5');
      });
    });
  });

  given('[case5] a trigg that is quarantined', () => {
    when('[t0] it comes by, and then one that is not', () => {
      then('the first is refused, and the second has the box', async () => {
        const { context } = sample.get();
        await setMechQuarantineOrder(
          {
            reach: { skill: TESTDB, trigg: HOOK, clone: null },
            scope: 'tree',
            reason: 'its port is taken',
            by: { actor: null, clone: null },
            now: now(),
          },
          context,
        );
        expect(await start(HOOK)).toEqual({ kind: 'quarantined' });
        expect(getLine()?.trigg).toEqual('call');
        expect(await start('call')).toMatchObject({ kind: 'open' });
      });
    });
  });
});
