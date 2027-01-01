import { genTempDir, given, then, when } from 'test-fns';

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getOneCgroupOoms } from './getOneCgroupOoms';

/** a dir with the two files as the kernel words them. what a real node says is in the tests of a keeper's strikes */
const genNode = (input: { whole?: string; local?: string }): string => {
  const node = genTempDir({ slug: 'cgroup-ooms' });
  if (input.whole !== undefined)
    writeFileSync(join(node, 'memory.events'), input.whole);
  if (input.local !== undefined)
    writeFileSync(join(node, 'memory.events.local'), input.local);
  return node;
};

const asEvents = (input: { oom: number; killed: number }): string =>
  `low 0\nhigh 7\nmax 9\noom ${input.oom}\noom_kill ${input.killed}\noom_group_kill 0\n`;

describe('getOneCgroupOoms', () => {
  given('[case1] a node where ram ran out', () => {
    when('[t0] it was by its own limit, and by one below it', () => {
      then('each is told apart', () => {
        const node = genNode({
          whole: asEvents({ oom: 5, killed: 3 }),
          local: asEvents({ oom: 2, killed: 0 }),
        });
        expect(getOneCgroupOoms({ node })).toEqual({
          killed: 3,
          met: { own: 2, below: 3 },
        });
      });
    });

    when('[t1] one more came between the two reads', () => {
      then('the count of those below is never under zero', () => {
        const node = genNode({
          whole: asEvents({ oom: 1, killed: 1 }),
          local: asEvents({ oom: 2, killed: 0 }),
        });
        expect(getOneCgroupOoms({ node })?.met).toEqual({ own: 2, below: 0 });
      });
    });
  });

  given('[case2] a node with no such count', () => {
    when('[t0] it is gone, or its kernel lacks one of the files', () => {
      then('it is null, never a zero', () => {
        const whole = asEvents({ oom: 1, killed: 1 });
        for (const node of [
          '/no/such/node',
          genNode({ whole }),
          genNode({ whole: 'low 0\n', local: whole }),
        ])
          expect(getOneCgroupOoms({ node })).toEqual(null);
      });
    });
  });
});
