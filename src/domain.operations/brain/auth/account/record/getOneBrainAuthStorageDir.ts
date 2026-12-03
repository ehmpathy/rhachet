import { join } from 'node:path';

/**
 * .what = the per-user dir where rhachet keeps a brain's account records and holders
 * .why = one owner of the path, so `set`, `get`, `use`, `del` and the spawn never disagree on it
 * .note = under the home dir, never a repo: a holder carries a year-long token, and one bad ignore
 *   rule would commit it (vision, a scope is a holder)
 */
export const getOneBrainAuthStorageDir = (input: {
  home: string;
  brain: string;
}): string =>
  join(input.home, '.rhachet', 'storage', 'brains.auth', input.brain);
