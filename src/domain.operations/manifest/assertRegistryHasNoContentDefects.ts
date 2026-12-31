import { ConstraintError } from 'helpful-errors';

import type { RoleRegistry } from '@src/domain.objects';
import { asRoleContentDefectLabels } from '@src/domain.operations/boot/asRoleContentDefectLabels';

import { getAllRegistryRoleContentDefects } from './getAllRegistryRoleContentDefects';

/**
 * .what = refuses a registry that would ship any role content defect, of any kind
 * .why = a consumer cannot repair a supplier's file, so its stop never holds on one; the one
 *        place the sin can be caught is the supplier's own build, where `repo introspect` runs
 *        before publish (`rule.forbid.consumers-who-suffer-for-supplier-sins`)
 *
 * .note = every defect is named at once, so one repair pass clears the gate
 */
export const assertRegistryHasNoContentDefects = async (input: {
  registry: RoleRegistry;
  dirRepo: string;
}): Promise<void> => {
  const defects = await getAllRegistryRoleContentDefects(input);
  if (defects.length === 0) return;
  throw new ConstraintError(
    `${defects.length} role content defect${defects.length === 1 ? '' : 's'} would ship to every consumer`,
    {
      defects: asRoleContentDefectLabels({ defects }),
      hint: 'solve each file named: restore or delete an orphan .md.min, remove the cache boundary literal from a said file, repair the boot.yml',
    },
  );
};
