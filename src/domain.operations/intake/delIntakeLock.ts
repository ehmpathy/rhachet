import { delFileSync } from '@src/infra/filesystem/delFileSync';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';

/**
 * .what = release a lock this capture owns; a lock another capture owns is left whole
 * .why = a capture that outlived its lock (taken over as stale) must never free the lock its
 *   successor now relies on
 */
export const delIntakeLock = (input: {
  lockPath: string;
  token: string;
}): void => {
  const content = getFileContentOrNull({ path: input.lockPath });
  if (content !== input.token) return;
  delFileSync({ path: input.lockPath });
};
