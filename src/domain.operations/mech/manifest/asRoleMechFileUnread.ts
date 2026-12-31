import type { MechFileRead } from '@src/domain.objects/mech/MechFileRead';
import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type { RoleMechManifest } from '@src/domain.objects/mech/RoleMechManifest';

/**
 * .what = a role's file that is owed and can't be read, with why
 * .why = what it had before stays, so whoever reads it has to tell it from one that says naught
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
