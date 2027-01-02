import { addDuration, type IsoTimeStamp, now, subDuration } from 'iso-time';
import { given, then, when } from 'test-fns';

import { useSampleMechTrees } from '@src/.test/infra/useSampleMechTrees';
import { daoMechBudgetStrikes } from '@src/access/daos/daoMechBudgetStrikes';
import { daoMechNotice } from '@src/access/daos/daoMechNotice';
import { MECH_CACHE_DIR } from '@src/domain.objects/mech/MECH_CACHE_DIR';
import type { MechLedgerRecord } from '@src/domain.objects/mech/MechLedgerRecord';
import { genMechOverheadMeter } from '@src/domain.operations/mech/invocation/genMechOverheadMeter';
import type { MechTreeDir } from '@src/domain.operations/mech/tree/genMechTreeDir';

import {
  chmodSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { setMechKeeperBreachRecorded } from './setMechKeeperBreachRecorded';

const SKILL = 'skill://repo=.this/role=any/skill=use.testdb';
const HOOK = 'hook://brain.onStop';

describe('setMechKeeperBreachRecorded', () => {
  const { home, genTree } = useSampleMechTrees({ slug: 'keeper-breach' });
  const ledger = (): string => join(home, '.rhachet/ledger');

  /** one leak in the box of a keeper that a hook filled, as a read of it finds one */
  const breakBox = (
    tree: MechTreeDir,
    slug: string,
    of: { at: IsoTimeStamp; root: string; node: string } = {
      at: now(),
      root: home,
      node: 'no-such-node',
    },
  ) => {
    const { at, root, node } = of;
    return setMechKeeperBreachRecorded(
      {
        breach: {
          slug,
          occurredAt: at,
          kind: 'strike',
          breach: {
            key: 'iron.ram.size',
            killed: 'TASK 1',
            limit: 'MiB 32',
          },
        },
        filled: { skill: SKILL, trigg: HOOK, clone: null },
        box: { node, limits: {} },
        now: at,
      },
      {
        tree,
        root,
        path: '',
        getOverhead: genMechOverheadMeter(),
      },
    );
  };
  const getAllTold = (tree: MechTreeDir): string[] =>
    daoMechNotice.get
      .all({ place: { tree: tree.tree, runtime: tree.dir } })
      .flatMap(({ notice }) =>
        notice.kind === 'write-lost' ? [notice.text] : [],
      );
  const getAllRecords = (): MechLedgerRecord[] =>
    readdirSync(ledger())
      .flatMap((name) => readFileSync(join(ledger(), name), 'utf8').split('\n'))
      .filter((line) => line.length > 0)
      .flatMap((line) => [JSON.parse(line)]);

  given('[case1] a disk that takes all of it', () => {
    const tree = genTree('sound');
    when('[t0] its box breaks three times', () => {
      then('each is on record, the quarantine too, and no loss', async () => {
        for (const slug of ['a.ram.1', 'a.ram.2', 'a.ram.3'])
          await breakBox(tree, slug);
        expect(getAllRecords().flatMap(({ kind }) => [kind])).toEqual([
          'keeper-stop',
          'keeper-stop',
          'keeper-stop',
          'quarantine',
        ]);
        expect(getAllTold(tree)).toEqual([]);
      });
    });
  });

  given('[case2] a disk that takes the strike, and no marker', () => {
    const tree = genTree('marker');
    when('[t0] the third lands', () => {
      then('the next stop is told of the marker', async () => {
        const links = join(home, '.rhachet/quarantine/trees');
        for (const slug of ['b.ram.1', 'b.ram.2']) await breakBox(tree, slug);
        mkdirSync(links, { recursive: true });
        chmodSync(links, 0o500);
        await breakBox(tree, 'b.ram.3').finally(() => chmodSync(links, 0o700));
        const [told, ...others] = getAllTold(tree);
        expect(others).toEqual([]);
        expect(told).toContain(
          '💥 MalfunctionError: a quarantine of use.testdb could not be written\n',
        );
      });
    });
  });

  given('[case3] a look at its box, made well after the breach', () => {
    const tree = genTree('look');
    when('[t0] it is on record', () => {
      then('it has the moment that its figures were read', async () => {
        const since = now();
        const at = subDuration(since, 'PT1H');
        const own = readFileSync('/proc/self/cgroup', 'utf8')
          .trim()
          .replace(/^.*0::/s, '');
        await breakBox(tree, 'd.ram.1', {
          at,
          root: '/sys/fs/cgroup',
          node: own,
        });

        // by its moment and not as the last one: in the first hour of a day it is in the file of the day before
        const [record, ...others] = getAllRecords().filter(
          (one) => one.occurredAt === at,
        );
        expect(others).toEqual([]);
        expect(record).toMatchObject({
          kind: 'keeper-stop',
          occurredAt: at,
          box: { node: expect.any(String) },
        });
        expect(Date.parse(record?.observedAt ?? '')).toBeGreaterThanOrEqual(
          Date.parse(since),
        );
      });
    });
  });

  given('[case4] a disk that takes no strike and no record', () => {
    const tree = genTree('neither');
    when('[t0] its box breaks', () => {
      then('the next stop is told of both, and naught is thrown', async () => {
        // no day's file can be opened, whichever day it is by then
        rmSync(ledger(), { recursive: true, force: true });
        for (const at of [now(), addDuration(now(), 'P1D')])
          mkdirSync(join(ledger(), `${at.slice(0, 10)}.jsonl`), {
            recursive: true,
          });
        const cache = join(tree.tree, MECH_CACHE_DIR);
        rmSync(cache, { recursive: true, force: true });
        mkdirSync(join(cache, '..'), { recursive: true });
        writeFileSync(cache, '');
        await breakBox(tree, 'c.ram.1').finally(() => {
          rmSync(cache);
          rmSync(ledger(), { recursive: true });
        });
        const [told, ...others] = getAllTold(tree);
        expect(others).toEqual([]);
        for (const what of ['strike', 'record'])
          expect(told).toContain(
            `a ${what} of use.testdb could not be written`,
          );
        expect(
          daoMechBudgetStrikes.get({
            tree: tree.tree,
            reach: { skill: SKILL, trigg: HOOK, clone: null },
          }),
        ).toEqual([]);
      });
    });
  });
});
