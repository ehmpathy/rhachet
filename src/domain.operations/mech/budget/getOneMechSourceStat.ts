import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';

import { statSync } from 'node:fs';
import type { MechSource } from './asMechBudgetsText';

/**
 * .what = when a file last changed, and its size, by whatever its link leads to; null where it leads
 *   nowhere, or no one may look
 */
export const getOneMechSourceStat = (input: {
  path: string;
}): MechSource['stat'] => {
  try {
    const { mtimeNs, size } = statSync(input.path, { bigint: true });
    return { mtimeNs, size };
  } catch (error) {
    if (asErrnoCode({ error }) === null) throw error;
    return null;
  }
};
