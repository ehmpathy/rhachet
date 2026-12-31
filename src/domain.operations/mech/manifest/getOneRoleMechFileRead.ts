import type { MechFileRead } from '@src/domain.objects/mech/MechFileRead';
import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type { RoleMechManifest } from '@src/domain.objects/mech/RoleMechManifest';

import { asMechFileLost } from './asMechFileLost';
import { asRoleMechManifestOfYaml } from './asRoleMechManifestOfYaml';
import { getOneMechFileText } from './getOneMechFileText';

/**
 * .what = a role's `mech.yml`, or a mod of one, as it is now; null where there is no such file
 */
export const getOneRoleMechFileRead = (input: {
  gitroot: string;
  file: string;
  owner: MechManifestFault['owner'];
}): MechFileRead<RoleMechManifest> | null => {
  const { file, owner } = input;
  const { text, lack } = getOneMechFileText(input);
  if (lack !== null) return asRoleMechFileUnread({ file, owner, what: lack });
  if (text === null) return null;
  const read = asRoleMechManifestOfYaml({ text, file, owner });
  return { file, text, ...read, lost: asMechFileLost(read) };
};

/**
 * .what = a role's file that is owed and can't be read, with why
 */
export const asRoleMechFileUnread = (input: {
  file: string;
  owner: MechManifestFault['owner'];
  what: string;
}): MechFileRead<RoleMechManifest> => ({
  file: input.file,
  text: null,
  manifest: {},
  places: {},
  faults: [
    {
      answer: 'unread',
      file: input.file,
      line: null,
      place: '',
      what: input.what,
      binds: 'what it last had, till it is fixed',
      owner: input.owner,
    },
  ],
  lost: 'whole',
});
