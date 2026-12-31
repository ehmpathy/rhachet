import { asPathSegmentOfUri } from '@src/infra/filesystem/asPathSegmentOfUri';

import { join } from 'node:path';
import type { MechAddressed } from './asMechOfAddress';

/**
 * .what = the one dir that a skill, or a hook's plain command, writes in: from the root of the worktree
 * .why = a disk key fences its invocations there, and a disk sum totals it, so each reader has to mean
 *   the same dir
 */
export const asMechDir = (input: { mech: MechAddressed }): string => {
  const { mech } = input;
  const own = ((): string => {
    if (mech.kind === 'skill') return `skill=${mech.skill}`;
    return 'file' in mech
      ? `shell=${asPathSegmentOfUri({ uri: mech.file })}`
      : `shell=${mech.call}`;
  })();
  return join(
    '.agent',
    '.cache',
    `repo=${mech.repo}`,
    `role=${mech.role}`,
    own,
  );
};
