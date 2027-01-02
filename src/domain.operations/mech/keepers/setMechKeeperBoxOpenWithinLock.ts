import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import { execSystemctlUser } from '@src/infra/systemd/execSystemctlUser';
import { isSystemdUnitMasked } from '@src/infra/systemd/isSystemdUnitMasked';

import type { ContextMechKeeper } from './genContextMechKeeper';

/**
 * .what = let a keeper's box be filled again, for whoever has its lock already
 *
 * .note = whoever fills it writes its own trigg on the box's line first: an engine may start a process again
 *   by itself, the moment that the mask is off (F170)
 */
export const setMechKeeperBoxOpenWithinLock = async (
  input: { slice: string },
  context: Pick<ContextMechKeeper, 'path'>,
): Promise<{ box: 'opened' | 'as-it-was' }> => {
  const { slice } = input;
  if (!isSystemdUnitMasked({ unit: slice })) return { box: 'as-it-was' };
  await execSystemctlUser({
    args: ['unmask', slice],
    path: context.path,
    wait: MECH_BUILTIN_LIMITS.box.unitWait,
  });
  return { box: 'opened' };
};
