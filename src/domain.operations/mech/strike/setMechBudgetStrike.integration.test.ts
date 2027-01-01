import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import { genSampleMechStrike } from '@src/.test/assets/genSampleMechStrike';
import { useSampleMechTrees } from '@src/.test/infra/useSampleMechTrees';
import { daoMechBudgetStrikes } from '@src/access/daos/daoMechBudgetStrikes';
import { daoMechNotice } from '@src/access/daos/daoMechNotice';
import { daoMechQuarantineOrder } from '@src/access/daos/daoMechQuarantineOrder';
import { delAllMechQuarantineOrders } from '@src/domain.operations/mech/quarantine/delAllMechQuarantineOrders';
import { getAllMechQuarantineOrdersPicked } from '@src/domain.operations/mech/quarantine/getAllMechQuarantineOrdersPicked';
import { setMechQuarantineOrdersUnwritten } from '@src/domain.operations/mech/quarantine/setMechQuarantineOrdersUnwritten';
import type { MechTreeDir } from '@src/domain.operations/mech/tree/genMechTreeDir';

import { chmodSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { setMechBudgetStrike } from './setMechBudgetStrike';

// a strike takes a lock and is synced to the disk, some 20 ms, and one case lands 500
jest.setTimeout(60_000);

const SKILL = 'skill://repo=.this/role=any/skill=say.hello';
const BY = { actor: null, clone: 'c1' };
const dayAt = (at: string) => asIsoTimeStamp(`2026-12-29T${at}:00.000Z`);

describe('setMechBudgetStrike', () => {
  const { home, genTree } = useSampleMechTrees({ slug: 'strike' });
  const reachOf = (trigg: string, clone: string | null = null) => ({
    skill: SKILL,
    trigg,
    clone,
  });
  const strikeAt = (
    tree: MechTreeDir,
    at: string,
    more: { trigg?: string; record?: string; clone?: string | null } = {},
  ) =>
    setMechBudgetStrike(
      {
        ...reachOf(more.trigg ?? 'call', more.clone ?? null),
        strike: genSampleMechStrike({ at, record: more.record, clone: 'c1' }),
        now: dayAt(at),
      },
      { tree },
    );
  const getOrder = (tree: MechTreeDir, trigg = 'call') =>
    daoMechQuarantineOrder.get.one({
      place: { kind: 'tree', tree: tree.tree },
      reach: reachOf(trigg),
    })?.order ?? null;
  const getAllInvocationsTold = (tree: MechTreeDir) =>
    daoMechNotice.get
      .all({ place: { tree: tree.tree, runtime: tree.dir } })
      .flatMap(({ notice }) =>
        notice.kind === 'struck' ? [notice.invocations] : [],
      );

  given('[case1] three within the hour', () => {
    const tree = genTree('thrice');
    const peer = genTree('peer');
    when('[t0] they land one after another', () => {
      then('the third quarantines, by whoever broke it last', async () => {
        for (const [at, count] of [
          ['14:00', 1],
          ['14:20', 2],
        ] as const)
          expect(await strikeAt(tree, at)).toEqual({
            kind: 'counted',
            count,
            window: 'PT1H',
            quarantine: null,
          });
        expect(await strikeAt(tree, '15:00')).toMatchObject({
          count: 3,
          quarantine: { by: 'this', marker: { kind: 'written' } },
        });
        const order = getOrder(tree);
        expect(order?.set).toEqual({ occurredAt: dayAt('15:00'), by: BY });
        expect(
          order && 'strikes' in order.grounds ? order.grounds.strikes : [],
        ).toHaveLength(3);
      });
      then('a call leaves no note, since its caller saw it', () => {
        expect(getAllInvocationsTold(tree)).toEqual([]);
      });
    });
    when('[t1] a fourth, that had begun before, lands late', () => {
      then('that same quarantine stands', async () => {
        const orderWas = getOrder(tree);
        expect(await strikeAt(tree, '15:01')).toMatchObject({
          quarantine: { by: 'earlier' },
        });
        expect(getOrder(tree)).toEqual(orderWas);
      });
    });
    when('[t2] a peer worktree, or a peer trigg, is asked for', () => {
      then('neither has any of it', async () => {
        expect(await strikeAt(peer, '15:00')).toMatchObject({ count: 1 });
        expect(getOrder(peer)).toEqual(null);
        expect(
          await strikeAt(tree, '15:00', { trigg: 'cron://PT1H' }),
        ).toMatchObject({ count: 1, window: 'PT3H' });
      });
    });
  });

  given('[case2] three that are too far apart', () => {
    const tree = genTree('apart');
    when('[t0] the first is 61 minutes before the last', () => {
      then('two count', async () => {
        await strikeAt(tree, '14:00');
        await strikeAt(tree, '14:30');
        expect(await strikeAt(tree, '15:01')).toMatchObject({
          count: 2,
          quarantine: null,
        });
      });
    });
  });

  given('[case3] one invocation, settled twice', () => {
    const tree = genTree('twice');
    when('[t0] its strike comes again', () => {
      then('it counts once', async () => {
        await strikeAt(tree, '14:00');
        expect(await strikeAt(tree, '14:00')).toMatchObject({ count: 1 });
      });
    });
    when('[t1] a settler died between the third strike and its marker', () => {
      then('the next that settles it writes the marker', async () => {
        for (const at of ['14:01', '14:02'])
          daoMechBudgetStrikes.append({
            tree: tree.tree,
            reach: reachOf('call'),
            strike: genSampleMechStrike({ at }),
            window: 'PT1H',
          });
        expect(getOrder(tree)).toEqual(null);
        expect(await strikeAt(tree, '14:02')).toMatchObject({
          count: 3,
          quarantine: { by: 'this' },
        });
        expect(getOrder(tree)).not.toEqual(null);
      });
    });
    when('[t2] one died past the marker, and before its record', () => {
      then('the next has that same order to record', async () => {
        const order = getOrder(tree);
        expect(await strikeAt(tree, '14:02')).toMatchObject({
          count: 3,
          quarantine: { by: 'this', order, marker: { kind: 'written' } },
        });
        expect(getOrder(tree)).toEqual(order);
      });
    });
  });

  given('[case4] many at one instant', () => {
    const tree = genTree('at-once');
    when('[t0] six land together', () => {
      then('each counts, and one of them quarantines', async () => {
        const all = await Promise.all(
          Array.from({ length: 6 }, (_, n) =>
            strikeAt(tree, '14:00', { record: `0a1b2c3d-1400-${n}` }),
          ),
        );
        const counts = all
          .flatMap((one) => (one.kind === 'counted' ? [one.count] : []))
          .sort();
        expect(counts).toEqual([1, 2, 3, 4, 5, 6]);
        expect(
          all.filter(
            (one) => one.kind === 'counted' && one.quarantine?.by === 'this',
          ),
        ).toHaveLength(1);
      });
    });
  });

  given('[case5] a lift', () => {
    const tree = genTree('lift');
    when('[t0] a strike from before it is settled after it', () => {
      then('it is dropped, and a later one is the first', async () => {
        for (const at of ['14:00', '14:01', '14:02']) await strikeAt(tree, at);
        const { picked } = getAllMechQuarantineOrdersPicked(
          { pick: reachOf('call'), among: 'tree' },
          { tree },
        );
        await delAllMechQuarantineOrders({
          found: picked,
          by: BY,
          now: dayAt('14:10'),
        });
        expect(await strikeAt(tree, '14:09')).toEqual({ kind: 'lifted' });
        expect(await strikeAt(tree, '14:11')).toMatchObject({ count: 1 });
        expect(getOrder(tree)).toEqual(null);
      });
    });
    when('[t1] it is quarantined once more', () => {
      then(
        'the order says when it was lifted before, and by whom',
        async () => {
          for (const at of ['14:12', '14:13']) await strikeAt(tree, at);
          expect(getOrder(tree)?.liftedBefore).toEqual({
            occurredAt: dayAt('14:10'),
            by: BY,
          });
        },
      );
    });
  });

  given('[case6] a hook, whose strikes no one sees as they land', () => {
    const tree = genTree('hook');
    const trigg = 'hook://brain.onStop';
    when('[t0] two land, and the second is settled twice', () => {
      then('one note has both, each once', async () => {
        await strikeAt(tree, '14:00', { trigg });
        await strikeAt(tree, '14:01', { trigg });
        await strikeAt(tree, '14:01', { trigg });
        expect(getAllInvocationsTold(tree)).toEqual([
          ['0a1b2c3d-1400-1', '0a1b2c3d-1401-1'],
        ]);
      });
    });
  });

  given('[case7] an event of one clone', () => {
    const tree = genTree('clone');
    const trigg = 'sock://github.events';
    when('[t0] it is struck for that clone', () => {
      then("no peer's count goes up", async () => {
        await strikeAt(tree, '14:00', { trigg, clone: 'c1' });
        expect(
          await strikeAt(tree, '14:01', { trigg, clone: 'c1' }),
        ).toMatchObject({ count: 2 });
        expect(
          await strikeAt(tree, '14:02', { trigg, clone: 'c2' }),
        ).toMatchObject({ count: 1 });
      });
    });
  });

  given('[case8] 500 strikes', () => {
    const tree = genTree('many');
    when('[t0] each is an invocation of its own', () => {
      then('the file has those of the window alone', async () => {
        for (let n = 0; n < 500; n++) {
          const hour = String(Math.floor(n / 60)).padStart(2, '0');
          const minute = String(n % 60).padStart(2, '0');
          await strikeAt(tree, `${hour}:${minute}`);
        }

        // 08:19 is the last; from 07:19 on they are 61
        expect(
          daoMechBudgetStrikes.get({ tree: tree.tree, reach: reachOf('call') }),
        ).toHaveLength(61);
      });
    });
  });

  given('[case9] a disk that takes the strike, and not the marker', () => {
    const tree = genTree('marker');
    when('[t0] the third lands', () => {
      const links = join(home, '.rhachet/quarantine/trees');
      then('the marker waits in ram, and a retry lands it once', async () => {
        for (const at of ['14:00', '14:01']) await strikeAt(tree, at);
        mkdirSync(links, { recursive: true });
        chmodSync(links, 0o500);
        const third = await strikeAt(tree, '14:02').finally(() =>
          chmodSync(links, 0o700),
        );
        expect(third).toMatchObject({
          quarantine: { by: 'this', marker: { kind: 'unwritten' } },
        });
        expect(getOrder(tree)).toEqual(null);
        expect(
          await setMechQuarantineOrdersUnwritten({}, { tree }),
        ).toMatchObject([{ kind: 'written' }]);
        expect(getOrder(tree)?.set.occurredAt).toEqual(dayAt('14:02'));
        expect(await setMechQuarantineOrdersUnwritten({}, { tree })).toEqual(
          [],
        );
      });
    });
  });
});
