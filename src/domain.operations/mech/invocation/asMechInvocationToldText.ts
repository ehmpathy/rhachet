import type { MechInvocationOutcome } from '@src/domain.objects/mech/MechInvocationOutcome';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { asMechQuarantineRefusedText } from '@src/domain.operations/mech/quarantine/asMechQuarantineRefusedText';
import { getAllMechQuarantineOrdersInReach } from '@src/domain.operations/mech/quarantine/getAllMechQuarantineOrdersInReach';
import { getOneRoleHomeRepo } from '@src/domain.operations/role/getOneRoleHomeRepo';

import { asMechInvocationOutcomeText } from './asMechInvocationOutcomeText';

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
  const { skill, trigg, clone, outcome } = input;
  const { tree } = context;
  const isQuarantined =
    outcome.how === 'refused' && outcome.cause === 'quarantined';

  // one that was lifted meanwhile is told by its word alone
  const [marker] = isQuarantined
    ? getAllMechQuarantineOrdersInReach(input, context)
    : [];
  if (marker)
    return asMechQuarantineRefusedText({ skill, trigg, tree, marker });
  return asMechInvocationOutcomeText({
    skill,
    trigg,
    tree,
    clone: trigg.startsWith('sock://') ? clone : null,
    outcome,
    report: null,
    breach: null,
    procs: [],
    home: getOneRoleHomeRepo({
      ref: { repo: asMechOfAddress({ address: skill })?.repo ?? '.this' },
      gitroot: tree,
    }),
  });
};
