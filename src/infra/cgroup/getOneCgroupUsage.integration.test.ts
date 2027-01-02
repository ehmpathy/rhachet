import { ConstraintError } from 'helpful-errors';
import { toMilliseconds } from 'iso-time';
import { given, then, useBeforeAll, when } from 'test-fns';

import { genSampleCgroupNode } from '@src/.test/infra/genSampleCgroupNode';
import { getOneCgroupUsage } from '@src/infra/cgroup/getOneCgroupUsage';
import { asQuantCount } from '@src/infra/quant/asQuantCount';
import type { IsoQuant } from '@src/infra/quant/IsoQuant';

import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** a bash in a node, that says `ready` once it has done its part, and stays */
const spawnIn = async (input: {
  node: string;
  does: string;
}): Promise<void> => {
  const child = spawn(
    'bash',
    [
      '-c',
      `echo $$ > "$0/cgroup.procs"; ${input.does}; echo ready; sleep 60; :`,
      input.node,
    ],
    { stdio: ['ignore', 'pipe', 'inherit'] },
  );
  await once(child.stdout, 'data');
};

const countOf = (quant: IsoQuant | null | undefined): number => {
  if (!quant) throw new ConstraintError('this kernel has no such figure');
  return asQuantCount({ quant });
};

describe('getOneCgroupUsage', () => {
  given('[case1] a node with a process that has spun, and has 8 MiB', () => {
    // taken as the node is made, so one whose setup fails is taken away too
    const teardowns: (() => void)[] = [];
    afterAll(() => teardowns.forEach((teardown) => teardown()));
    const scene = useBeforeAll(async () => {
      const sample = genSampleCgroupNode({ slug: 'usage' });
      teardowns.push(sample.teardown);
      writeFileSync(join(sample.node, 'cpu.max'), '50000 100000');
      await spawnIn({
        node: sample.node,
        does: 'LC_ALL=C; text=$(head -c 8388608 /dev/zero | tr "\\0" x); for ((i = 0; i < 100000; i++)); do :; done',
      });
      return sample;
    });

    when('[t0] it is asked', () => {
      then('each figure is as the kernel has it', async () => {
        const usage = getOneCgroupUsage({ node: scene.node });
        if (!usage?.cpu || !usage.throttled)
          throw new ConstraintError('this kernel has no such figure', {
            usage,
          });
        const { ram, tasks } = usage;
        expect(toMilliseconds(usage.cpu)).toBeGreaterThan(20);
        expect(toMilliseconds(usage.throttled)).toBeGreaterThan(0);
        expect(countOf(ram.now)).toBeGreaterThan(8 * 1024 ** 2);
        expect(countOf(ram.max)).toBeGreaterThanOrEqual(countOf(ram.now));
        expect(countOf(ram.cache)).toBeLessThan(countOf(ram.now));

        // the shell is there, and by now or soon the sleep it waits on
        expect(['TASK 1', 'TASK 2']).toContain(tasks.now);
        expect(countOf(tasks.max)).toBeGreaterThan(2);
      });

      then('it is told apart from one made again by its name', () => {
        const usage = getOneCgroupUsage({ node: scene.node });
        expect(usage?.slug).toMatch(/^[0-9a-f]{8}\.\d+$/);
        expect(usage?.slug.split('.')[1]).toEqual(
          String(statSync(scene.node).ino),
        );
      });
    });
  });

  given('[case2] no node there', () => {
    when('[t0] it is asked', () => {
      then('there is none', () => {
        expect(
          getOneCgroupUsage({ node: '/sys/fs/cgroup/no-such-node' }),
        ).toEqual(null);
      });
    });
  });
});
