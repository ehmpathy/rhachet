import type { BrainAuthHolder } from '@src/domain.objects/BrainAuthHolder';
import { setFileAtomic } from '@src/infra/setFileAtomic';

import { chmodSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { getOneBrainAuthHolderPath } from './getOneBrainAuthHolderPath';

/**
 * .what = write the holder at its scope, whole, mode 0600
 * .why = `use` puts an account at a scope; `set` rewrites each holder of a renewed account
 * .note = the dir is 0700 and the file lands 0600 from birth (setFileAtomic), so a reader never
 *   sees half a file and the token is never readable by another user, not even for an instant
 */
export const setBrainAuthHolder = (input: {
  home: string;
  brain: string;
  holder: BrainAuthHolder;
}): void => {
  const path = getOneBrainAuthHolderPath({
    home: input.home,
    brain: input.brain,
    scope: input.holder.scope,
  });
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  chmodSync(dirname(path), 0o700);
  setFileAtomic(
    { path, content: JSON.stringify(input.holder) },
    { mode: 0o600 },
  );
};
