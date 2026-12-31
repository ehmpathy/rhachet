import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = have the kernel end every process in a node, and in all below it, at once
 * .why = it goes by the node, so none that forks meanwhile gets away
 *
 * .note = a node that isn't there has none to end
 */
export const setCgroupEnded = (input: { node: string }): void => {
  try {
    writeFileSync(join(input.node, 'cgroup.kill'), '1');
  } catch (error) {
    if (!['ENOENT', 'ENODEV'].includes(asErrnoCode({ error }) ?? ''))
      throw error;
  }
};
