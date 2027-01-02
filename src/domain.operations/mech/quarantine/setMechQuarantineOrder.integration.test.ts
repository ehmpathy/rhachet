import { MalfunctionError } from 'helpful-errors';
import { asIsoTimeStamp } from 'iso-time';
import { getError, given, then, useThen, when } from 'test-fns';

import { genSampleMechStrike } from '@src/.test/assets/genSampleMechStrike';
import { useSampleMechTrees } from '@src/.test/infra/useSampleMechTrees';
import { daoMechLedger } from '@src/access/daos/daoMechLedger';
import { daoMechQuarantineOrder } from '@src/access/daos/daoMechQuarantineOrder';
import { MechQuarantineOrder } from '@src/domain.objects/mech/MechQuarantineOrder';
import type { MechTreeDir } from '@src/domain.operations/mech/tree/genMechTreeDir';
import type { MechTreeOnDisk } from '@src/domain.operations/mech/tree/genMechTreeOnDisk';

import {
  chmodSync,
  existsSync,
  mkdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { delAllMechQuarantineOrders } from './delAllMechQuarantineOrders';
import { delMechQuarantineOrdersOfGone } from './delMechQuarantineOrdersOfGone';
import { getAllMechQuarantineOrdersInReach } from './getAllMechQuarantineOrdersInReach';
import { getAllMechQuarantineOrdersPicked } from './getAllMechQuarantineOrdersPicked';
import { getOneMechSnoozeActive } from './getOneMechSnoozeActive';
import { setMechQuarantineMarkerWithinLock } from './setMechQuarantineMarkerWithinLock';
import { setMechQuarantineOrder } from './setMechQuarantineOrder';
import { setMechQuarantineOrdersUnwritten } from './setMechQuarantineOrdersUnwritten';
import { setMechQuarantineSnoozed } from './setMechQuarantineSnoozed';
import { withMechSkillLock } from './withMechSkillLock';

const HELLO = 'skill://repo=.this/role=any/skill=say.hello';
const WAX = 'skill://repo=surfschool/role=surfer/skill=wax.board';
const HOOK = 'hook://brain.onStop';
const BY = { actor: null, clone: 'c1' };
const PEER = { actor: 'foreman', clone: 'c2' };
const timeAt = (at: string) => asIsoTimeStamp(`2026-12-29T${at}:00.000Z`);

interface Reach {
  skill: string | null;
  trigg: string | null;
  clone: string | null;
}
const reachOf = (of: Partial<Reach>): Reach => ({
  skill: null,
  trigg: null,
  clone: null,
  ...of,
});

describe('a quarantine by hand', () => {
  const { home, genTree } = useSampleMechTrees({ slug: 'by-hand' });
  const set = (
    tree: MechTreeOnDisk,
    of: Partial<Reach>,
    more: Partial<{
      scope: 'tree' | 'grove';
      reason: string | null;
      at: string;
      by: typeof PEER | typeof BY;
    }> = {},
  ) =>
    setMechQuarantineOrder(
      {
        reach: reachOf(of),
        scope: more.scope ?? 'tree',
        reason: more.reason === undefined ? 'it eats the disk' : more.reason,
        by: more.by ?? BY,
        now: timeAt(more.at ?? '14:00'),
      },
      { tree },
    );
  const del = async (
    tree: MechTreeDir,
    of: Partial<Reach>,
    among: 'tree' | 'grove' = 'tree',
  ) => {
    const { picked, wider } = getAllMechQuarantineOrdersPicked(
      { pick: reachOf(of), among },
      { tree },
    );
    const done = await delAllMechQuarantineOrders({
      found: picked,
      by: PEER,
      now: timeAt('15:00'),
    });
    return { ...done, wider };
  };
  const getAllRefusals = (
    tree: MechTreeDir,
    of: { skill: string; trigg?: string; clone?: string },
  ) =>
    getAllMechQuarantineOrdersInReach(
      { skill: of.skill, trigg: of.trigg ?? 'call', clone: of.clone ?? null },
      { tree: tree.tree, runtime: tree.dir },
    ).flatMap((marker) => [[marker.place.kind, marker.reach]]);

  /** each act on a quarantine that is on record for this worktree */
  const getAllActs = async (tree: MechTreeDir) => {
    const acts: unknown[] = [];
    await daoMechLedger.get.all(
      {
        since: timeAt('00:00'),
        until: timeAt('23:00'),
        scope: { kind: 'tree', tree: tree.tree, tree8: tree.tree8 },
      },
      (record) => {
        if (record.kind === 'quarantine')
          acts.push([record.act, record.order.skill, record.by.clone]);
      },
    );
    return acts;
  };

  given('[case1] a skill, on each trigg', () => {
    const tree = genTree('set');
    const peer = genTree('set-peer');
    when('[t0] it is set for this worktree', () => {
      then('it binds here on every trigg, and nowhere else', async () => {
        const { order, marker, lost } = await set(tree, { skill: HELLO });
        expect(marker.kind).toEqual('written');
        expect(lost).toEqual(null);
        expect(order).toMatchObject({
          tree: tree.tree,
          grounds: { reason: 'it eats the disk' },
          set: { occurredAt: timeAt('14:00'), by: BY },
        });
        for (const trigg of ['call', HOOK])
          expect(getAllRefusals(tree, { skill: HELLO, trigg })).toHaveLength(1);
        expect(getAllRefusals(tree, { skill: WAX })).toEqual([]);
        expect(getAllRefusals(peer, { skill: HELLO })).toEqual([]);
      });
      then('git sees none of it', () => {
        expect(existsSync(`${tree.tree}/.agent/.cache/.gitignore`)).toEqual(
          true,
        );
      });
    });
    when('[t1] it is set once more, by a peer', () => {
      then('who set it first stays, the reason is the last', async () => {
        const { order } = await set(
          tree,
          { skill: HELLO },
          { reason: 'and the net', at: '14:30', by: PEER },
        );
        expect(order).toMatchObject({
          grounds: { reason: 'and the net' },
          set: { occurredAt: timeAt('14:00'), by: BY },
        });
        expect(await getAllActs(tree)).toEqual([['set', HELLO, 'c1']]);
      });
    });
    when('[t2] it is lifted, twice', () => {
      then('the first lifts it, and that is on record once', async () => {
        expect((await del(tree, { skill: HELLO })).lifted).toHaveLength(1);
        expect(await del(tree, { skill: HELLO })).toEqual({
          lifted: [],
          wider: [],
          lost: null,
          faults: [],
        });
        expect(getAllRefusals(tree, { skill: HELLO })).toEqual([]);
        expect(await getAllActs(tree)).toEqual([
          ['set', HELLO, 'c1'],
          ['lifted', HELLO, 'c2'],
        ]);
      });
    });
  });

  given('[case2] words that would bind naught, or say naught', () => {
    const tree = genTree('refused');
    for (const [index, [title, of, reason]] of (
      [
        ['neither a skill nor a trigg', {}, 'why'],
        ['no reason', { skill: HELLO }, null],
        ['a blank reason', { skill: HELLO }, '  '],
        ['a cron for one clone', { trigg: 'cron://PT1H', clone: 'c1' }, 'why'],
      ] as const
    ).entries())
      when(`[t${index}] it is set with ${title}`, () => {
        then('it is refused, and the fix is named', async () => {
          const error = await getError(set(tree, of, { reason }));
          expect(error.constructor.name).toEqual('ConstraintError');
          expect(error.message).toMatchSnapshot();
        });
      });
  });

  given('[case3] one for the whole box', () => {
    const tree = genTree('grove');
    const peer = genTree('grove-peer');
    when('[t0] it is set from one worktree', () => {
      then('a peer is refused too, and lifts it from there', async () => {
        await set(tree, { skill: WAX }, { scope: 'grove' });
        for (const one of [tree, peer])
          expect(getAllRefusals(one, { skill: WAX })).toEqual([
            ['grove', reachOf({ skill: WAX })],
          ]);

        // a lift of the worktree's own leaves it, and says so
        const own = await del(peer, { skill: WAX });
        expect(own.lifted).toEqual([]);
        expect(own.wider).toHaveLength(1);
        expect((await del(peer, { skill: WAX }, 'grove')).lifted).toMatchObject(
          [{ reach: { skill: WAX, tree: null } }],
        );
        expect(getAllRefusals(tree, { skill: WAX })).toEqual([]);
      });
    });
    when('[t1] a peer worktree has one of its own', () => {
      then('a pick across the box finds it, by its link', async () => {
        await set(peer, { skill: HELLO, trigg: 'call' });
        expect((await del(tree, { skill: HELLO })).lifted).toEqual([]);
        const { lifted } = await del(tree, { skill: HELLO }, 'grove');
        expect(lifted).toMatchObject([
          { reach: { skill: HELLO, tree: peer.tree } },
        ]);
        expect(getAllRefusals(peer, { skill: HELLO })).toEqual([]);
      });
    });
  });

  given('[case4] a narrow one inside wider ones', () => {
    const tree = genTree('wider');
    when('[t0] a call is judged', () => {
      then('each that refuses it is found, the narrowest first', async () => {
        await set(tree, { trigg: HOOK });
        await set(tree, { skill: HELLO });
        await set(tree, { skill: HELLO, trigg: HOOK });
        await set(tree, { skill: HELLO, trigg: HOOK, clone: 'c1' });
        const own = { skill: HELLO, trigg: HOOK, clone: 'c1' };
        expect(getAllRefusals(tree, own)).toEqual([
          ['tree', reachOf(own)],
          ['tree', reachOf({ skill: HELLO, trigg: HOOK })],
          ['tree', reachOf({ skill: HELLO })],
          ['tree', reachOf({ trigg: HOOK })],
        ]);
      });
    });
    when('[t1] that skill is lifted on that trigg', () => {
      then('the wider ones stand, and are named', async () => {
        const { lifted, wider } = await del(tree, {
          skill: HELLO,
          trigg: HOOK,
        });
        expect(lifted).toHaveLength(2);
        const reaches = wider.flatMap((one) => [one.reach]);
        expect(reaches).toHaveLength(2);
        for (const one of [{ skill: HELLO }, { trigg: HOOK }])
          expect(reaches).toContainEqual({ ...reachOf(one), tree: tree.tree });
      });
    });
  });

  given('[case5] a marker that no one can read', () => {
    const tree = genTree('torn');
    when('[t0] its text is cut short', () => {
      then('it binds still, and a del lifts it', async () => {
        const { marker } = await set(tree, { skill: HELLO });
        writeFileSync(marker.path, '{"skill"');
        expect(getAllRefusals(tree, { skill: HELLO })).toHaveLength(1);
        expect((await del(tree, { skill: HELLO })).lifted).toHaveLength(1);
        expect(existsSync(marker.path)).toEqual(false);
      });
    });
  });

  given('[case6] a clone that is gone', () => {
    const tree = genTree('gone');
    const peer = genTree('gone-peer');
    when('[t0] what was set for it is swept', () => {
      then('that alone goes, in each worktree', async () => {
        await set(tree, { skill: HELLO, clone: 'c1' });
        await set(peer, { trigg: HOOK, clone: 'c1' });
        await set(tree, { skill: WAX });
        const { lifted } = await delMechQuarantineOrdersOfGone(
          { clones: ['c1', 'c9'], now: timeAt('16:00') },
          { tree },
        );
        expect(lifted).toHaveLength(2);
        expect(getAllRefusals(tree, { skill: WAX })).toHaveLength(1);
        expect(await getAllActs(tree)).toContainEqual(['lifted', HELLO, 'c1']);
      });
    });
    when('[t1] a worktree with a quarantine is removed', () => {
      then('its link goes at the next sweep', async () => {
        rmSync(peer.tree, { recursive: true });
        await delMechQuarantineOrdersOfGone(
          { clones: [], now: timeAt('16:00') },
          { tree },
        );
        expect(daoMechQuarantineOrder.trees.all()).not.toContain(peer.tree);
        expect(daoMechQuarantineOrder.trees.all()).toContain(tree.tree);
      });
    });
  });

  given('[case7] a reminder that is to be quiet', () => {
    const tree = genTree('snooze');
    const snooze = (
      of: Partial<Reach>,
      more: { span?: 'PT30M' | 'PT31M' | 'PT0S'; reason?: string } = {},
    ) =>
      setMechQuarantineSnoozed(
        {
          pick: reachOf(of),
          span: more.span ?? null,
          reason: more.reason ?? 'kai is on it',
          by: BY,
          now: timeAt('14:00'),
        },
        { tree },
      );
    when('[t0] it is snoozed with no span', () => {
      then('it is for 15 minutes, and the quarantine stands', async () => {
        await set(tree, { skill: HELLO });
        await set(tree, { skill: HELLO, trigg: HOOK }, { scope: 'grove' });
        const done = snooze({ skill: HELLO });
        expect(done.snooze.range).toEqual({
          since: timeAt('14:00'),
          until: timeAt('14:15'),
        });
        expect(done.snoozed).toHaveLength(2);
        expect(
          daoMechQuarantineOrder.snooze.get({
            tree: tree.tree,
            of: 'grove',
            reach: reachOf({ skill: HELLO, trigg: HOOK }),
          })?.reason,
        ).toEqual('kai is on it');
        expect(getAllRefusals(tree, { skill: HELLO })).toHaveLength(1);
        expect(
          snooze({ skill: HELLO }, { span: 'PT30M' }).snooze.range.until,
        ).toEqual(timeAt('14:30'));
      });
    });
    when('[t1] the quarantine is lifted, and set again', () => {
      then('the new one is not quiet', async () => {
        await del(tree, { skill: HELLO });
        await set(tree, { skill: HELLO });
        expect(
          daoMechQuarantineOrder.snooze.get({
            tree: tree.tree,
            of: 'tree',
            reach: reachOf({ skill: HELLO }),
          }),
        ).toEqual(null);
      });
    });
    when('[t2] it is asked for what it may not do', () => {
      then('each is refused, and the fix is named', async () => {
        for (const ask of [
          () => snooze({ skill: HELLO }, { reason: ' ' }),
          () => snooze({ skill: HELLO }, { span: 'PT31M' }),
          () => snooze({ skill: HELLO }, { span: 'PT0S' }),
          () => snooze({ skill: WAX }),
        ]) {
          const error = await getError(async () => ask());
          expect(error.constructor.name).toEqual('ConstraintError');
          expect(error.message).toMatchSnapshot();
        }
      });
    });
  });

  given('[case12] a grove quarantine that was lifted, and set again', () => {
    const tree = genTree('stale-snooze');
    const reach = reachOf({ skill: HELLO, trigg: HOOK });
    const getMarker = () =>
      getAllMechQuarantineOrdersInReach(
        { skill: HELLO, trigg: HOOK, clone: null },
        { tree: tree.tree, runtime: tree.dir },
      )[0];

    when('[t0] it is snoozed, then lifted and set again', () => {
      then('the snooze of the first is not the second’s', async () => {
        await set(tree, reach, { scope: 'grove', at: '13:00' });
        setMechQuarantineSnoozed(
          {
            pick: reach,
            span: null,
            reason: 'kai is on it',
            by: BY,
            now: timeAt('14:00'),
          },
          { tree },
        );
        const first = getMarker();
        if (!first)
          throw new MalfunctionError('it left no marker', { tree, reach });
        expect(
          getOneMechSnoozeActive({
            marker: first,
            tree: tree.tree,
            now: timeAt('14:05'),
          })?.reason,
        ).toEqual('kai is on it');

        // the snooze file of a grove quarantine stays where it is, as it is lifted
        await del(tree, reach, 'grove');
        await set(tree, reach, { scope: 'grove', at: '14:10' });
        const second = getMarker();
        if (!second)
          throw new MalfunctionError('set again, it left no marker', {
            ...{ tree, reach },
          });
        expect(
          getOneMechSnoozeActive({
            marker: second,
            tree: tree.tree,
            now: timeAt('14:12'),
          }),
        ).toEqual(null);
      });
    });
  });

  given('[case8] one that strikes set', () => {
    const tree = genTree('over-strikes');
    when('[t0] a person sets the same by hand', () => {
      then('its date stays, and it is by that person', async () => {
        const reach = reachOf({ skill: HELLO, trigg: 'call' });
        setMechQuarantineMarkerWithinLock(
          {
            order: new MechQuarantineOrder({
              ...reach,
              tree: tree.tree,
              set: { occurredAt: timeAt('13:00'), by: BY },
              grounds: { strikes: [genSampleMechStrike({ at: '13:00' })] },
              liftedBefore: null,
            }),
          },
          { tree },
        );
        const { order } = await set(tree, reach, { by: PEER });
        expect(order).toMatchObject({
          grounds: { reason: 'it eats the disk' },
          set: { occurredAt: timeAt('13:00'), by: PEER },
        });
      });
    });
  });

  /** a set while the box's links dir takes no new link, as a full or a shut disk would */
  const setWithDiskShut = async (tree: MechTreeOnDisk, of: Partial<Reach>) => {
    const links = join(home, '.rhachet/quarantine/trees');
    mkdirSync(links, { recursive: true });
    chmodSync(links, 0o500);
    return set(tree, of).finally(() => chmodSync(links, 0o700));
  };

  given('[case9] a disk that takes no marker', () => {
    const tree = genTree('unwritten');
    const reach = { skill: HELLO, trigg: 'call' };
    when('[t0] a person sets one by hand', () => {
      const set0 = useThen('it is set', async () => {
        const done = await setWithDiskShut(tree, reach);
        return {
          done,
          refusals: getAllRefusals(tree, { skill: HELLO }),
        };
      });
      then('it waits in ram, and binds from there', () => {
        expect(set0.done.marker.kind).toEqual('unwritten');
        expect(set0.refusals).toEqual([
          ['unwritten', reachOf({ skill: HELLO, trigg: 'call' })],
        ]);
      });
      then('a retry passes it by while a peer is at that skill', async () => {
        const of = { skill: HELLO, of: 'tree' as const, tree };
        const done = await withMechSkillLock(of, () =>
          setMechQuarantineOrdersUnwritten({}, { tree }),
        );
        expect(done).toEqual([]);
        expect(getAllRefusals(tree, { skill: HELLO })).toEqual([
          ['unwritten', reachOf({ skill: HELLO, trigg: 'call' })],
        ]);
      });
      then('a retry lands it on the disk, once', async () => {
        expect(
          await setMechQuarantineOrdersUnwritten({}, { tree }),
        ).toMatchObject([{ kind: 'written' }]);
        expect(getAllRefusals(tree, { skill: HELLO })).toEqual([
          ['tree', reachOf({ skill: HELLO, trigg: 'call' })],
        ]);
        expect(await setMechQuarantineOrdersUnwritten({}, { tree })).toEqual(
          [],
        );
      });
    });
  });

  given('[case9b] such a disk, and a shell with no runtime dir', () => {
    const tree = genTree('unwritten-nowhere');
    when('[t0] a person sets one by hand', () => {
      then('it fails loud, for it has no place to wait', async () => {
        const error = await getError(
          setWithDiskShut({ ...tree, dir: null }, { skill: HELLO }),
        );
        expect(error).toBeInstanceOf(MalfunctionError);
        expect(error.message).toContain('this quarantine could not be set');
        expect(error.message).toContain('then set it again');
        expect(getAllRefusals(tree, { skill: HELLO })).toEqual([]);
      });
    });
  });

  given('[case10] a lift that comes before the retry', () => {
    const tree = genTree('unwritten-lifted');
    when('[t0] one that waits in ram is lifted', () => {
      const lifted = useThen('it is set, then lifted', async () => {
        await setWithDiskShut(tree, { skill: HELLO, trigg: 'call' });
        return del(tree, { skill: HELLO, trigg: 'call' });
      });
      then('the lift took it', () => {
        expect(lifted.lifted).toHaveLength(1);
        expect(getAllRefusals(tree, { skill: HELLO })).toEqual([]);
      });
      then('a retry does not undo it', async () => {
        expect(await setMechQuarantineOrdersUnwritten({}, { tree })).toEqual(
          [],
        );
        expect(getAllRefusals(tree, { skill: HELLO })).toEqual([]);
      });
    });
  });

  given('[case11] two that lift one at the same instant', () => {
    const tree = genTree('race');
    when('[t0] both are done', () => {
      then('one did it, and it is on record once', async () => {
        await set(tree, { skill: HELLO });
        const both = await Promise.all([
          del(tree, { skill: HELLO }),
          del(tree, { skill: HELLO }),
        ]);
        expect(both.flatMap((one) => one.lifted)).toHaveLength(1);
        expect(await getAllActs(tree)).toHaveLength(2);
        expect(getAllRefusals(tree, { skill: HELLO })).toEqual([]);
      });
    });
  });
});
