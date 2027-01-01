import type { IsoTimeStamp } from 'iso-time';

import type { MechInvocationOutcome } from '@src/domain.objects/mech/MechInvocationOutcome';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { getOneMechCallOfAddress } from '@src/domain.operations/mech/address/getOneMechCallOfAddress';
import { asMechQuarantineRefusedText } from '@src/domain.operations/mech/quarantine/asMechQuarantineRefusedText';
import { getAllMechQuarantineOrdersInReach } from '@src/domain.operations/mech/quarantine/getAllMechQuarantineOrdersInReach';
import { getOneRoleHomeRepo } from '@src/domain.operations/role/getOneRoleHomeRepo';

import { asMechInTheWayNodes } from './asMechInTheWayNodes';
import { asMechOutcomeText } from './asMechOutcomeText';
import { getAllMechInvocationsInTheWay } from './getAllMechInvocationsInTheWay';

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
    now: IsoTimeStamp;
  },
  context: { tree: string; runtime: string | null },
): string | null => {
  const { skill, trigg, outcome, now } = input;
  const { tree } = context;
  const home = getOneRoleHomeRepo({
    ref: { repo: asMechOfAddress({ address: skill })?.repo ?? '.this' },
    gitroot: tree,
  });
  const call = getOneMechCallOfAddress({ address: skill }, { tree });
  const isQuarantined =
    outcome.how === 'refused' && outcome.cause === 'quarantined';

  // one that was lifted meanwhile is told by its word alone
  const [marker] = isQuarantined
    ? getAllMechQuarantineOrdersInReach(input, context)
    : [];
  if (marker)
    return asMechQuarantineRefusedText({
      skill,
      trigg,
      call,
      tree,
      marker,
      home,
    });
  const alive = getAllMechInvocationsInTheWay(
    { of: { skill, trigg, places: [] }, slug: null, outcome, now },
    context,
  );
  return asMechOutcomeText({
    skill,
    trigg,
    call,
    outcome,
    report: null,
    home,
    inTheWay: asMechInTheWayNodes({ alive, now }),
  });
};
