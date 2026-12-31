import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import { useSampleMechTrees } from '@src/.test/infra/useSampleMechTrees';
import type { MechTreeDir } from '@src/domain.operations/mech/invocation/genMechTreeDir';
import { setMechQuarantineOrder } from '@src/domain.operations/mech/quarantine/setMechQuarantineOrder';

import { getAllMechSockQuarantineReaches } from './getAllMechSockQuarantineReaches';

const SOCK = 'sock://github.events';
const HELLO = 'skill://repo=.this/role=any/skill=say.hello';
const WAX = 'skill://repo=surfschool/role=surfer/skill=wax.board';

describe('getAllMechSockQuarantineReaches', () => {
  const { genTree } = useSampleMechTrees({ slug: 'sock-reaches' });
  const set = (
    tree: MechTreeDir,
    of: { skill: string | null; trigg: string | null; clone: string | null },
    scope: 'tree' | 'grove',
  ) =>
    setMechQuarantineOrder(
      {
        reach: of,
        scope,
        reason: 'it floods the log',
        by: { actor: null, clone: null },
        now: asIsoTimeStamp('2026-12-29T14:00:00.000Z'),
      },
      { tree },
    );
  const getAll = (tree: MechTreeDir, clone: string | null) =>
    getAllMechSockQuarantineReaches(
      { recipient: { trigg: SOCK, clone }, skills: [HELLO, WAX] },
      { places: { tree, runtime: tree.dir } },
    );

  given('[case1] two skills on a sock, each kept off it another way', () => {
    const tree = genTree('ways');
    when('[t0] one is of the grove, and one of a clone alone', () => {
      then('each has its own reach, and not that of the call', async () => {
        await set(tree, { skill: HELLO, trigg: null, clone: null }, 'grove');
        await set(tree, { skill: WAX, trigg: SOCK, clone: 'c1' }, 'tree');
        const ofGrove = { skill: HELLO, trigg: null, tree: null, clone: null };
        expect(getAll(tree, 'c1')).toEqual([
          ofGrove,
          { skill: WAX, trigg: SOCK, tree: tree.tree, clone: 'c1' },
        ]);
        expect(getAll(tree, null)).toEqual([ofGrove]);
      });
    });
    when('[t1] one more is of every skill on that sock', () => {
      then('it is there once, though it keeps off both', async () => {
        await set(tree, { skill: null, trigg: SOCK, clone: null }, 'tree');
        expect(
          getAll(tree, null).filter(({ skill }) => skill === null),
        ).toHaveLength(1);
      });
    });
  });
});
