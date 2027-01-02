import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';

import { readlinkSync } from 'node:fs';
import { join } from 'node:path';
import { getOneSystemdUserDir } from './getOneSystemdUserDir';

/**
 * .what = is this unit of the person's own masked, so that systemd starts it for no one?
 * .why = a mask is a link of that name to `/dev/null`, so it is read with no call to systemd
 */
export const isSystemdUnitMasked = (input: { unit: string }): boolean => {
  try {
    return (
      readlinkSync(join(getOneSystemdUserDir(), input.unit)) === '/dev/null'
    );
  } catch (error) {
    // none is there, or it is a plain file
    if (['ENOENT', 'EINVAL'].includes(asErrnoCode({ error }) ?? ''))
      return false;
    throw error;
  }
};
