import { MechFile } from '@src/domain.objects/MechFile';
import type { MechLine } from '@src/domain.objects/MechLine';
import type { MechFileOfRole } from '@src/domain.operations/mech/getAllMechFilesOfRepo';

/**
 * .what = a mech.yml of a role, with the given lines
 */
export const genSampleMechFileOfRole = (input: {
  repoSlug: string;
  roleSlug: string;
  lines: MechLine[];
}): MechFileOfRole => {
  const path = `.agent/repo=${input.repoSlug}/role=${input.roleSlug}/mech.yml`;
  return {
    repoSlug: input.repoSlug,
    roleSlug: input.roleSlug,
    path,
    file: new MechFile({ path, maxHooks: null, lines: input.lines }),
  };
};
