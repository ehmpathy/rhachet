import { asFnv64Hex } from '@src/infra/hash/asFnv64Hex';

import { join } from 'node:path';

/**
 * .what = the file that is locked for one fact of a worktree's, or of the whole box
 * .why = whoever guards the same has to lock the same file. it is never the data itself, since a file
 *   written whole takes the place of the one a peer has locked
 *
 * .note = `dir` is the worktree's own runtime dir, or `rhachet/` above it for what is the whole box's
 * .note = the gate names its own the same way: a word for the kind, and the name of the one
 */
export const asMechLockPath = (input: {
  dir: string;

  /**
   * `skill`: all of one skill's strikes, markers, and lifts, by its address, or `*` for a quarantine of a trigg alone.
   * `units`: each cron and sock that is installed, all by the one name `*`. `sock-recipient`: the events of one
   * sock for one recipient. `sock-pair`: who runs those of one trigg for that recipient. of both, the pair's first
   */
  of: {
    kind:
      | 'slice'
      | 'skill'
      | 'ledger'
      | 'units'
      | 'sock-recipient'
      | 'sock-pair';
    name: string;
  };
}): string =>
  join(
    input.dir,
    'locks',
    asFnv64Hex({ text: `${input.of.kind} ${input.of.name}` }),
  );
