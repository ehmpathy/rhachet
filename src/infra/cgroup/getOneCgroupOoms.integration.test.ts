import { genTempDir, given, then, when } from 'test-fns';

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getOneCgroupOoms } from './getOneCgroupOoms';
import * as getOneCgroupTextAs from './getOneCgroupText';

/**
 * .mock = the read of a cgroup file, wrapped: each read is the real one, and a test may add one after
 * .why = no one can time a real one to fall between two reads
 * .real = `setMechKeeperStrikes.integration.test.ts` has ram run out in a real node
 */
jest.mock('./getOneCgroupText', () => {
  const real =
    jest.requireActual<typeof getOneCgroupTextAs>('./getOneCgroupText');
  return { getOneCgroupText: jest.fn(real.getOneCgroupText) };
});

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

    when('[t1] its own limit is met once more, between the two reads', () => {
      then('no count of those below is less than there were', () => {
        const node = genNode({
          whole: asEvents({ oom: 3, killed: 1 }),
          local: asEvents({ oom: 1, killed: 0 }),
        });

        /**
         * .mock = none: each read goes through, and the first one is followed by one more, as the kernel counts it
         * .why = no one can time a real one to fall between two reads
         * .real = `setMechKeeperStrikes.integration.test.ts` has ram run out in a real node
         */
        const readText =
          jest.requireActual<typeof getOneCgroupTextAs>(
            './getOneCgroupText',
          ).getOneCgroupText;
        const spy = jest
          .mocked(getOneCgroupTextAs.getOneCgroupText)
          .mockImplementationOnce((input) => {
            const text = readText(input);
            writeFileSync(
              join(node, 'memory.events'),
              asEvents({ oom: 4, killed: 2 }),
            );
            writeFileSync(
              join(node, 'memory.events.local'),
              asEvents({ oom: 2, killed: 0 }),
            );
            return text;
          });
        const met = getOneCgroupOoms({ node })?.met;
        spy.mockReset().mockImplementation(readText);
        expect(met?.below).toBeGreaterThanOrEqual(2);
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
