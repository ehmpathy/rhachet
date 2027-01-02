import type { Role } from '@src/domain.objects/Role';

import { dirname, join } from 'node:path';

/**
 * .what = where the `mech.yml` of a role's build goes, or null for a role that has no `mech`
 * .why = the build declares its mechs in code, with no path to a file. beside its readme is where
 *   its `boot.yml` and `keyrack.yml` are too, so a publish ships it with them
 */
export const asMechFilePathOfRole = (input: {
  role: Pick<Role, 'readme' | 'mech'>;
}): string | null =>
  input.role.mech ? join(dirname(input.role.readme.uri), 'mech.yml') : null;
