import { MalfunctionError } from 'helpful-errors';
import { type IsoTimeStamp, now } from 'iso-time';
import { given, then, when } from 'test-fns';

import {
  genSampleMechKeeperBox,
  TESTDB,
} from '@src/.test/infra/genSampleMechKeeperBox';
import { daoMechNotice } from '@src/access/daos/daoMechNotice';
import type {
  MechKeeperEngine,
  MechKeeperEngineKept,
  MechKeeperEngineReach,
} from '@src/domain.objects/mech/MechKeeperEngine';
import { getAllMechSlicesCompiled } from '@src/domain.operations/mech/budget/getAllMechSlicesCompiled';

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  execMechKeeperRelay,
  type MechKeeperRelayWord,
} from './execMechKeeperRelay';

// systemd reads all of this person's units at each reload, a second or more where there are many
jest.setTimeout(120_000);

/** an engine that is no program at all: what it says is the test's to choose */
const genSampleEngine = (input: {
  slug: string;
  reach: MechKeeperEngineReach | 'never';
  outside?: MechKeeperEngineKept[];
}): MechKeeperEngine & { calls: string[] } => {
  const { slug, reach, outside = [] } = input;
  const calls: string[] = [];
  return {
    slug,
    calls,
    getOneReach: async () => {
      if (reach === 'never') return new Promise(() => {});
      return reach;
    },
    genStandIn: async ({ box }) => {
      calls.push(`stand-in ${box.slice}`);
      return {
        env: { [`${slug.toUpperCase()}_HOST`]: 'unix:///in/its/box' },
        getAllOutsideBox: async () => outside,
        close: async () => {
          calls.push('close');
        },
      };
    },
    getAllKeptOfBoxes: async () => [],
  };
};

const VAT: MechKeeperEngineKept = {
  box: null,
  noun: 'vat',
  name: 'testdb-postgres',
  cure: 'boat rm testdb-postgres',
};

describe('execMechKeeperRelay', () => {
  const sample = genSampleMechKeeperBox({
    slug: 'keeper-relay',
    budget: { ram: 'MiB 64', depth: 'TASK 16' },
  });
  beforeAll(() => sample.setup());
  afterAll(() => sample.teardown());

  /** one relay, whose invocation is over as soon as it could start */
  const run = async (
    engines: MechKeeperEngine[],
    ask: { sums: string[]; path?: string } = { sums: [] },
  ): Promise<{
    before: MechKeeperRelayWord[];
    after: MechKeeperRelayWord[];
  }> => {
    const { context } = sample.get();
    const said: MechKeeperRelayWord[] = [];
    let end: (at: IsoTimeStamp) => void = () => {};
    const over = new Promise<IsoTimeStamp>((done) => {
      end = done;
    });
    let upTo = 0;
    await execMechKeeperRelay(
      {
        skill: TESTDB,
        trigg: 'call',
        clone: null,
        sums: ask.sums,
        now: now(),
      },
      {
        keeper: { ...context, path: ask.path ?? context.path },
        engines,
        tell: (word) => {
          said.push(word);
          if (word.word !== 'ready') return;
          upTo = said.length;
          end(now());
        },
        over,
      },
    );
    return { before: said.slice(0, upTo), after: said.slice(upTo) };
  };
  const getAllSaid = (words: MechKeeperRelayWord[]): string[] =>
    words.flatMap((one) => (one.word === 'said' ? [one.text] : []));
  const getAllNotices = () => {
    const { tree, dir } = sample.get().context.tree;
    return daoMechNotice.get
      .all({ place: { tree, runtime: dir } })
      .flatMap(({ notice }) => [notice]);
  };
  const getAllSums = () =>
    getAllMechSlicesCompiled({ gitroot: sample.get().context.tree.tree }).sums;

  given('[case1] a box with no engine on it', () => {
    when('[t0] the first invocation there starts, its sums not up yet', () => {
      then('they are made, its box is named, and that is all', async () => {
        const { context, box } = sample.get();
        const { before, after } = await run(
          [genSampleEngine({ slug: 'boat', reach: 'absent' })],
          { sums: getAllSums().flatMap(({ slice }) => [slice]) },
        );
        expect(before).toEqual([
          { word: 'box', node: box.node },
          { word: 'ready' },
        ]);
        expect(after).toEqual([]);
        // a loop over none proves naught, so there are some
        expect(getAllSums().length).toBeGreaterThan(0);
        for (const { node } of getAllSums())
          expect(existsSync(join(context.root, node))).toEqual(true);
        expect(sample.systemd.getAllDropins(context.tree.tree8)).toHaveLength(
          3,
        );
      });
    });
  });

  given('[case2] an engine whose processes can go in the box', () => {
    when('[t0] what it was asked for was up from before', () => {
      then(
        'its calls go by the stand-in, and that one is told of',
        async () => {
          const boat = genSampleEngine({
            slug: 'boat',
            reach: 'boxable',
            outside: [VAT],
          });
          const { before, after } = await run([boat]);
          expect(before.slice(1)).toEqual([
            { word: 'env', name: 'BOAT_HOST', value: 'unix:///in/its/box' },
            { word: 'ready' },
          ]);
          expect(boat.calls).toEqual([
            `stand-in ${sample.get().box.slice}`,
            'close',
          ]);
          expect(getAllSaid(after).join('')).toMatchSnapshot();
          expect(getAllNotices()).toMatchObject([
            { kind: 'process-outside', skill: TESTDB },
          ]);
        },
      );
    });
    when('[t1] it had two of them, and then none', () => {
      then('both are told of, and then the notice goes', async () => {
        const two = await run([
          genSampleEngine({
            slug: 'boat',
            reach: 'boxable',
            outside: [
              VAT,
              { ...VAT, name: 'testdb-redis', cure: 'boat rm testdb-redis' },
            ],
          }),
        ]);
        expect(getAllSaid(two.after).join('')).toMatchSnapshot();
        expect(getAllNotices()).toHaveLength(1);

        const none = await run([
          genSampleEngine({ slug: 'boat', reach: 'boxable' }),
        ]);
        expect(none.after).toEqual([]);
        expect(getAllNotices()).toEqual([]);
      });
    });
  });

  given('[case3] engines that are of no use to the box', () => {
    when('[t0] two never answer', () => {
      then('each is one line, for the wait of one', async () => {
        const began = Date.now();
        const { before } = await run([
          genSampleEngine({ slug: 'boat', reach: 'never' }),
          genSampleEngine({ slug: 'raft', reach: 'never' }),
        ]);
        expect(Date.now() - began).toBeLessThan(9_000);
        expect(getAllSaid(before).join('')).toMatchSnapshot();
        expect(getAllNotices()).toEqual([]);
      });
    });
    when('[t1] one is not this person’s own', () => {
      then('it is one line, and no stand-in', async () => {
        const boat = genSampleEngine({ slug: 'boat', reach: 'unboxable' });
        const { before } = await run([boat]);
        expect(getAllSaid(before).join('')).toMatchSnapshot();
        expect(boat.calls).toEqual([]);
      });
    });
  });

  given('[case4] a systemd that does not do as asked', () => {
    when('[t0] a sum is to be made', () => {
      then('a plain node it is, and no engine is asked', async () => {
        const asked: string[] = [];
        const boat: MechKeeperEngine = {
          ...genSampleEngine({ slug: 'boat', reach: 'boxable' }),
          getOneReach: async () => {
            asked.push('boat');
            throw new MalfunctionError(
              'a fault of its own, that no one awaits',
              { engine: 'boat' },
            );
          },
        };
        const { before, after } = await run([boat], {
          sums: getAllSums().flatMap(({ slice }) => [slice]),
          path: '/nowhere',
        });
        expect(asked).toEqual([]);
        expect(before).toMatchObject([{ word: 'plain' }, { word: 'ready' }]);
        expect(after).toEqual([]);
      });
    });
  });
});
