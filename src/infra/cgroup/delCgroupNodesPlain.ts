import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';

import { type Dirent, readdirSync, rmdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = take away a node of the kernel's and all below it, from the innermost out; `busy` where a process
 *   is in one still
 * .why = the kernel takes away only a node with none below it, and by a plain `rmdir`
 *
 * .note = a slice stays, and what is plain below it goes: systemd made it, and takes it away itself
 */
export const delCgroupNodesPlain = (input: {
  node: string;
}): 'gone' | 'busy' => {
  const below = getAllDirsIn(input.node);
  const outcomes = Array.from(below, (name) =>
    delCgroupNodesPlain({ node: join(input.node, name) }),
  );
  if (outcomes.includes('busy')) return 'busy';
  if (input.node.endsWith('.slice')) return 'gone';
  try {
    rmdirSync(input.node);
  } catch (error) {
    const code = asErrnoCode({ error });
    if (code === 'EBUSY' || code === 'ENOTEMPTY') return 'busy';
    if (code !== 'ENOENT') throw error;
  }
  return 'gone';
};

/** the kernel may take a node away as it is read: `ENODEV` */
const getAllDirsIn = (node: string): string[] => {
  const entries = ((): Dirent[] => {
    try {
      return readdirSync(node, { withFileTypes: true });
    } catch (error) {
      if (['ENOENT', 'ENODEV'].includes(asErrnoCode({ error }) ?? ''))
        return [];
      throw error;
    }
  })();
  return entries.flatMap((entry) => (entry.isDirectory() ? [entry.name] : []));
};
