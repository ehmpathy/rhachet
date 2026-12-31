import { ConstraintError } from 'helpful-errors';

import { getOneCgroupDelegated } from '@src/infra/cgroup/getOneCgroupDelegated';

import { randomBytes } from 'node:crypto';
import { mkdirSync, readdirSync, rmdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = a node of the kernel's own tree, for one test, in this person's part of it
 * .why = only the kernel can say what is in a node, so a test asks a real one
 *
 * .note = its name is new each time, and `teardown` ends what is in it and takes it away
 */
export const genSampleCgroupNode = (input: {
  slug: string;
}): { root: string; name: string; node: string; teardown: () => void } => {
  const found = getOneCgroupDelegated({ pid: process.pid });
  if (found.root === null)
    throw new ConstraintError(
      'this test needs a user manager, and this process is below none',
      {
        why: found.why,
        hint: 'run it where `systemctl --user` answers: loginctl enable-linger',
      },
    );
  const name = `rhachet.test-${input.slug}-${randomBytes(4).toString('hex')}`;
  const node = join(found.root, name);
  mkdirSync(node);
  return {
    root: found.root,
    name,
    node,
    teardown: () => {
      writeFileSync(join(node, 'cgroup.kill'), '1');
      for (const one of getAllNodesIn(node).reverse())
        for (let tries = 0; tries < 200; tries++) {
          try {
            rmdirSync(one);
            break;
          } catch {
            // the kernel is at its last process still
            Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5);
          }
        }
    },
  };
};

/** a node and each one below it, from the top down */
const getAllNodesIn = (node: string): string[] => [
  node,
  ...readdirSync(node, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? getAllNodesIn(join(node, entry.name)) : [],
  ),
];
