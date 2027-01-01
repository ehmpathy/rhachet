import type {
  MechSockEventRecord,
  MechSockRecipientRef,
} from '@src/domain.objects/mech/MechSockEventRecord';
import { asMechTriggsPaired } from '@src/domain.operations/mech/triggs/asMechTriggsPaired';
import { getAllMechCarriersOfRole } from '@src/domain.operations/mech/triggs/getAllMechCarriersOfRole';
import { isMechSockTriggMatched } from '@src/domain.operations/mech/triggs/socks/isMechSockTriggMatched';

import type { MechNoticeLook } from './genMechNoticeLook';

/**
 * .what = an event whose trigg is gone: what has to be so before an `--again` of it can work
 * .why = a command that a notice prints has to work once all that it says to do first is done
 *
 * .note = `ready`: one that is installed here would have it. `to-install`: a role here declares one, and no unit
 *   is it. `to-declare`: no role of this recipient does, or the repo forbids it
 * .note = by the very rules that an `--again` goes by: `asMechSockEventAgain`
 */
export const getOneMechSockWayBack = (
  input: { recipient: MechSockRecipientRef; event: MechSockEventRecord },
  look: Pick<MechNoticeLook, 'view' | 'units'>,
): { word: 'ready' | 'to-install' | 'to-declare' } => {
  const { trigg, clone } = input.recipient;
  const { kind } = input.event;
  const { declared, ...view } = look.view;
  const fits = declared.filter((one) => {
    const { tree, clones } = getAllMechCarriersOfRole({ role: one.role, view });
    return (
      one.trigg === trigg &&
      (clone === null ? tree === 'carries' : clones.includes(clone)) &&
      isMechSockTriggMatched({ kind, filter: one.filter })
    );
  });
  if (fits.length === 0) return { word: 'to-declare' };
  const { pairs } = asMechTriggsPaired({
    installed: look.units.flatMap(({ triggs }) => triggs),
    declared,
  });
  const isAnyInstalled = pairs.some((pair) => fits.includes(pair.declared));
  return { word: isAnyInstalled ? 'ready' : 'to-install' };
};
