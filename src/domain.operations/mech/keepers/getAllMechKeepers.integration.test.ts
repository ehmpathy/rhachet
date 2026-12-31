import { addDuration, now } from 'iso-time';
import { given, then, when } from 'test-fns';

import {
  genSampleMechKeeperBox,
  TESTDB,
} from '@src/.test/infra/genSampleMechKeeperBox';
import { setMechQuarantineOrder } from '@src/domain.operations/mech/quarantine/setMechQuarantineOrder';
import { getAllMechBoxLooks } from '@src/domain.operations/mech/report/getAllMechBoxLooks';
import { asQuantCount } from '@src/infra/quant/asQuantCount';

import { getAllMechKeepers } from './getAllMechKeepers';
import { setMechKeeperBoxShut } from './setMechKeeperBoxShut';

// systemd reads all of this person's units at each reload, a second or more where there are many
jest.setTimeout(120_000);

describe('getAllMechKeepers', () => {
  const sample = genSampleMechKeeperBox({
    slug: 'keepers-all',
    budget: { ram: 'MiB 64', depth: 'TASK 16' },
  });
  beforeAll(() => sample.setup());
  afterAll(() => sample.teardown());

  const reason = 'tests in later turns share one postgres';
  const look = (at = now()) =>
    getAllMechKeepers(
      { keepers: [{ skill: TESTDB, reason }], now: at },
      sample.get().context,
    );
  const getAllLooks = () => {
    const { tree, tree8 } = sample.get().context.tree;
    return (['tree', 'grove'] as const).flatMap((kind) => [
      getAllMechBoxLooks({
        scope: kind === 'grove' ? { kind } : { kind, tree, tree8 },
        now: now(),
      }).filter((one) => one.skill === TESTDB),
    ]);
  };

  given('[case1] a keeper that was never started', () => {
    when('[t0] it is looked at', () => {
      then('it keeps naught up, and no report has a look at it', () => {
        expect(look()).toEqual([
          { skill: TESTDB, reason, box: { kind: 'empty' } },
        ]);
        expect(getAllLooks()[0]).toEqual([]);
      });
    });
  });

  given('[case2] a server that a call left up', () => {
    when('[t0] it is looked at', () => {
      then('what it uses is there, beside each cap', async () => {
        await sample.make();
        sample.note('call');
        await sample.start('kept', 'sleep 300 & wait');
        const [seen] = look();
        if (seen?.box.kind !== 'up') throw new Error('it is up');
        expect(seen.box.filled).toMatchObject({ trigg: 'call', clone: null });
        const [cpu, ram, depth] = seen.box.uses;

        // up for a moment, so a rate would be of its start alone
        expect(cpu).toEqual({ key: 'iron.cpu.rate', used: null, cap: null });
        expect(ram).toMatchObject({ key: 'iron.ram.size', cap: 'MiB 64' });
        expect(asQuantCount({ quant: ram?.used ?? 'B 0' })).toBeGreaterThan(0);
        expect(depth).toMatchObject({ key: 'proc.depth', cap: 'TASK 16' });
        expect(
          asQuantCount({ quant: depth?.used ?? 'TASK 0' }),
        ).toBeGreaterThan(0);
      });
      then('an hour later its rate is known', () => {
        const [seen] = look(addDuration(now(), 'PT1H'));
        expect(seen?.box).toMatchObject({
          kind: 'up',
          uses: [{ key: 'iron.cpu.rate', used: 'CORE 0' }, {}, {}],
        });
      });
      then('both scopes of a report have one look at it', () => {
        // a peer suite may have a box of its own up, so the grove's are picked by node
        const [ofTree = [], ofGrove = []] = getAllLooks();
        expect(ofTree).toHaveLength(1);
        expect(ofTree[0]).toMatchObject({ skill: TESTDB, trigg: 'call' });
        const node = ofTree[0]?.look.box.node;
        expect(
          ofGrove.filter(({ look }) => look.box.node === node),
        ).toHaveLength(1);
      });
    });
    when('[t1] it is shut by hand, then its trigg is quarantined', () => {
      then('who shut it is told', async () => {
        const { context, box } = sample.get();
        const { slice } = box;
        await setMechKeeperBoxShut({ skill: TESTDB, now: now() }, context);
        expect(look()[0]?.box).toEqual({ kind: 'shut', slice, by: 'del' });
        await setMechQuarantineOrder(
          {
            reach: { skill: TESTDB, trigg: 'call', clone: null },
            scope: 'tree',
            reason: 'its port is taken',
            by: { actor: null, clone: null },
            now: now(),
          },
          context,
        );
        expect(look()[0]?.box).toEqual({
          kind: 'shut',
          slice,
          by: 'quarantine',
        });
      });
    });
  });
});
