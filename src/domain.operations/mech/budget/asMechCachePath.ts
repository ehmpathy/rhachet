import { MECH_CACHE_DIR } from '@src/domain.objects/mech/MECH_CACHE_DIR';

import { join } from 'node:path';

/** what rhachet keeps of a repo's mechs, by name */
const MECH_CACHE_FILES = {
  /** the flat file: each limit, for the gate */
  budgets: 'budgets.tsv',

  /** each manifest as it was last whole, for the compile */
  manifests: 'manifests.last.json',
};

/**
 * .what = where a file of the mechs' own cache is
 */
export const asMechCachePath = (input: {
  gitroot: string;
  of: keyof typeof MECH_CACHE_FILES;
}): string => join(input.gitroot, MECH_CACHE_DIR, MECH_CACHE_FILES[input.of]);
