import type { MechInvocationOutcome } from '@src/domain.objects/mech/MechInvocationOutcome';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { asMechQuarantineRefusedText } from '@src/domain.operations/mech/quarantine/asMechQuarantineRefusedText';
import { getAllMechQuarantineOrdersInReach } from '@src/domain.operations/mech/quarantine/getAllMechQuarantineOrdersInReach';
import { getOneRoleHomeRepo } from '@src/domain.operations/role/getOneRoleHomeRepo';

import { asMechOutcomeText } from './asMechOutcomeText';

/**
 * .what = what a caller is told of an outcome that no settler has a word on: turned away, cut short, or lost
 * .why = the gate reads no yaml and has no list of cures. it says the one word, and whoever called it can
 *   take the time to say the rest
 */
export const asMechInvocationToldText = (
  input: {
    skill: string;
    trigg: string;
    clone: string | null;
    outcome: MechInvocationOutcome;
  },
  context: { tree: string; runtime: string | null },
): string | null => {
  const { skill, trigg, outcome } = input;
  const { tree } = context;
  const isQuarantined =
    outcome.how === 'refused' && outcome.cause === 'quarantined';

  // one that was lifted meanwhile is told by its word alone
  const [marker] = isQuarantined
    ? getAllMechQuarantineOrdersInReach(input, context)
    : [];
  if (marker) {
    const mech = asMechOfAddress({ address: skill });
    const home = getOneRoleHomeRepo({
      ref: { repo: mech?.repo ?? '.this' },
      gitroot: tree,
    });
    return asMechQuarantineRefusedText({ skill, trigg, tree, marker, home });
  }
  return asMechOutcomeText({ skill, trigg, outcome, report: null });
};
