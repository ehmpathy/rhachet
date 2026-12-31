import type { MechFileRead } from '@src/domain.objects/mech/MechFileRead';
import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type { RepoMechManifest } from '@src/domain.objects/mech/RepoMechManifest';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';

import { asMechFileLost } from './asMechFileLost';
import { asRepoMechManifestOfYaml } from './asRepoMechManifestOfYaml';
import { getAllMechModsOfRepo } from './getAllMechModsOfRepo';
import { getAllRoleRefsWithDir } from './getAllRoleRefsWithDir';
import { getOneMechFileText } from './getOneMechFileText';
import {
  getOneRoleMechStatus,
  type RoleMechStatus,
} from './getOneRoleMechStatus';

/**
 * .what = where a repo says what all its mechs may use together
 */
export const REPO_MECH_FILE = '.agent/budget.mech.yml';

/**
 * .what = each file here that says aught of a mech: each role's, with its mod, and the repo's
 * .why = one read of the whole, so the compile, the units, and the reports see the same set
 *
 * .note = a `repo=.this` role counts with no `boot.yml` too: what it runs is no part of what it boots
 * .note = `faults` are those that no file above has: a mod that is over no role
 */
export const getAllMechManifestsOfRepo = (input: {
  gitroot: string;
}): {
  roles: { ref: RoleLinkRef; status: RoleMechStatus }[];
  repo: MechFileRead<RepoMechManifest> | null;
  faults: MechManifestFault[];
} => {
  const { gitroot } = input;
  const refs = getAllRoleRefsWithDir({ gitroot });
  const { mods, faults } = getAllMechModsOfRepo({ gitroot, refs });
  return {
    roles: Array.from(refs, (ref) => ({
      ref,
      status: getOneRoleMechStatus({ ref, gitroot, mods }),
    })),
    repo: getOneRepoMechFileRead({ gitroot }),
    faults,
  };
};

/**
 * .what = the repo's own file as it is now; null where there is none
 */
const getOneRepoMechFileRead = (input: {
  gitroot: string;
}): MechFileRead<RepoMechManifest> | null => {
  const file = REPO_MECH_FILE;
  const { text, lack } = getOneMechFileText({ ...input, file });
  if (lack !== null)
    return {
      file,
      text: null,
      manifest: {},
      places: {},
      faults: [
        {
          answer: 'unread',
          file,
          line: null,
          place: '',
          what: lack,
          binds: 'what it last had, till it is fixed',
          owner: 'here',
        },
      ],
      lost: 'whole',
    };
  if (text === null) return null;
  const read = asRepoMechManifestOfYaml({ text, file });
  return { file, text, ...read, lost: asMechFileLost(read) };
};
