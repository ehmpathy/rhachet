import { ConstraintError } from 'helpful-errors';

import type { Role } from '@src/domain.objects/Role';

import { writeFileSync } from 'node:fs';
import { asMechFilePathOfRole } from './asMechFilePathOfRole';
import { asYamlOfRoleMechManifest } from './asYamlOfRoleMechManifest';
import { getOneMechFileByHand } from './getOneMechFileByHand';

/**
 * .what = writes a role's `mech` out as its `mech.yml`, and gives back the path; null where it has none
 * .why = a repo that uses the role reads the file, never the build
 *
 * .note = a `mech.yml` that a person wrote is never written over: the two would say different things,
 *   and theirs would be lost. it is the author's to pick one
 */
export const setMechFileOfRole = (input: {
  role: Role;
  rhachet: { version: string };
}): { path: string } | null => {
  const { role, rhachet } = input;
  const path = asMechFilePathOfRole({ role });
  if (!path || !role.mech) return null;

  // refuse to write over a file that no build wrote
  if (getOneMechFileByHand({ role }))
    throw new ConstraintError(
      `role ${role.slug} has a mech.yml written by hand, and a \`mech\` in its build`,
      {
        path,
        hint: 'keep one. move what the file says into `mech` of the build, then delete the file',
      },
    );

  writeFileSync(
    path,
    asYamlOfRoleMechManifest({ manifest: role.mech, rhachet }),
  );
  return { path };
};
