import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';

import { join } from 'node:path';

/**
 * .what = one file of a node, as the kernel has it now; empty where this kernel has no such file, or the node
 *   isn't there
 *
 * .note = a node may be taken away as it is read, which is `ENODEV`, and is the same
 */
export const getOneCgroupText = (input: {
  node: string;
  file: string;
}): string => {
  const path = join(input.node, input.file);
  try {
    return getFileContentOrNull({ path }) ?? '';
  } catch (error) {
    if (asErrnoCode({ error }) === 'ENODEV') return '';
    throw error;
  }
};
