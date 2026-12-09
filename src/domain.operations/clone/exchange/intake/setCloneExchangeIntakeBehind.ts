import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = set the `.behind` file the dispatcher's fast path reads: present when a consumer still owes work
 * .why = a failed consumer leaves the same records past its cursor, so the next stop must run the intake
 *   step even with no new transcript byte
 *
 * .note = idempotent: a file set stays set, and a file removed stays removed
 */
export const setCloneExchangeIntakeBehind = (input: {
  intakeDir: string;
  isBehind: boolean;
}): void => {
  const path = join(input.intakeDir, '.behind');
  if (input.isBehind) writeFileSync(path, '', { mode: 0o600 });
  if (!input.isBehind && existsSync(path)) rmSync(path);
};
