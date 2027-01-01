import type { MechFileRead } from '@src/domain.objects/mech/MechFileRead';
import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type { RoleMechManifest } from '@src/domain.objects/mech/RoleMechManifest';

import { asMechFileLost } from './asMechFileLost';
import { asRoleMechFileUnread } from './asRoleMechFileUnread';
import { asRoleMechManifestOfYaml } from './asRoleMechManifestOfYaml';
import { getOneMechFileText } from './getOneMechFileText';

/**
 * .what = a role's `mech.yml`, or a mod of one, as it is now; null where there is no such file
 */
export const getOneRoleMechFileRead = (input: {
  gitroot: string;
  file: string;
  owner: MechManifestFault['owner'];
  by: 'role' | 'mod';
}): MechFileRead<RoleMechManifest> | null => {
  const { file, owner, by } = input;
  const { text, lack } = getOneMechFileText(input);

  // what keeps a file from a read is of this box, whoever wrote it
  if (lack !== null)
    return asRoleMechFileUnread({ file, owner: 'here', what: lack });
  if (text === null) return null;
  const read = asRoleMechManifestOfYaml({ text, file, owner, by });
  return { file, text, ...read, lost: asMechFileLost(read) };
};
