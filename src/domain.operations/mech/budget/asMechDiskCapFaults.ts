import {
  MECH_BUDGET_KEYS_LISTED,
  type MechBudgetKey,
} from '@src/domain.objects/mech/MechBudgetKey';
import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type { MechManifestPlaces } from '@src/domain.objects/mech/MechManifestPlaces';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';

/** a path of one key in a layer that only lowers: a sum, a maximum, or a cap of one trigg */
const PATH_OF_CAP = /^(budget|triggs\..*\]\.budget)\.(sum|per\.maximum)\.(.+)$/;

/**
 * .what = a fault for each disk sum, disk maximum, and disk cap of a trigg that caps no skill
 * .why = a disk key is the skill's to give, so such a cap lowers what is there and gives naught (F322).
 *   where no skill under it has the key, its author thinks a disk is capped that isn't
 *
 * .note = asked of the limits that are about to be written, those a role last had among them: a typo in
 *   one role takes no sum away
 */
export const asMechDiskCapFaults = (input: {
  files: {
    /**
     * .what = the role it is of; null for the repo's own file
     */
    ref: RoleLinkRef | null;
    places: MechManifestPlaces;
  }[];
  used: { ref: RoleLinkRef; key: MechBudgetKey }[];
}): MechManifestFault[] =>
  input.files.flatMap(({ ref, places }) => {
    const usedHere = input.used.filter(
      (one) =>
        ref === null ||
        (one.ref.repo === ref.repo && one.ref.role === ref.role),
    );
    return Object.entries(places).flatMap(([path, at]): MechManifestFault[] => {
      const [, , layer, name] = PATH_OF_CAP.exec(path) ?? [];
      const key = MECH_BUDGET_KEYS_LISTED.find((one) => one === name);
      if (!key || !isDiskKey(key)) return [];
      const isCapped =
        layer === 'sum'
          ? usedHere.length > 0
          : usedHere.some((one) => one.key === key);
      if (isCapped) return [];
      return [
        {
          answer: 'ignored',
          file: at.file,
          line: at.line,
          place: at.place,
          what: `no skill under it has ${layer === 'sum' ? 'a disk key' : `\`${key}\``}, so it caps none. write it on the skill that fills the disk`,
          binds: 'no disk limit, from here',
          owner: at.owner,
        },
      ];
    });
  });

const isDiskKey = (key: MechBudgetKey): boolean =>
  key === 'iron.disk.size' || key === 'iron.disk.rate';
