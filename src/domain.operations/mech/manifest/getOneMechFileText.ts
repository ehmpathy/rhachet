import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';

import { join } from 'node:path';

/**
 * .what = the words of one manifest file, null where none is there, or why it can't be read
 * .why = a dir where the file goes, or a file no one may read, is a fault that is named, and never a
 *   throw: the read runs in an init and ahead of a skill (`[i020]`)
 *
 * .note = a link that leads nowhere reads as no file; who asks knows whether one is owed
 */
export const getOneMechFileText = (input: {
  gitroot: string;
  file: string;
}): { text: string | null; lack: null } | { text: null; lack: string } => {
  try {
    const text = getFileContentOrNull({
      path: join(input.gitroot, input.file),
    });
    return { text, lack: null };
  } catch (error) {
    const code = asErrnoCode({ error });
    if (code === null) throw error;
    return {
      text: null,
      lack:
        code === 'EISDIR'
          ? 'it is a dir, where a file goes. take the dir out'
          : `it can't be read (${code}). let its owner read it, as by \`chmod u+r\``,
    };
  }
};
