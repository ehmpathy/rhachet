import type { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';
import { withHostMutex } from '@src/infra/lock/withHostMutex';

import { getOneBrainAuthHolderPath } from './getOneBrainAuthHolderPath';

/**
 * .what = run a section while this host's mutex over one scope's holder is held
 * .why = `use`, a renew, and a `del` sweep each read a holder and then write it; without one lock a
 *   rival write lands between the read and the write, and a `use` reports `landed` for an account the
 *   scope no longer reads (r7)
 * .note = keyed on the holder's own path, so a write at one scope never waits on another scope
 * .note = NOT reentrant, same as `withHostMutex`
 */
export const withBrainAuthHolderMutex = async <T>(
  input: { home: string; brain: string; scope: BrainAuthScope },
  logic: () => Promise<T>,
): Promise<T> =>
  withHostMutex(
    { home: input.home, path: getOneBrainAuthHolderPath(input) },
    logic,
  );
