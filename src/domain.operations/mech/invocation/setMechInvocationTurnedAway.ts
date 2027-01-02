import type { IsoTimeStamp } from 'iso-time';

import { daoMechQuarantineOrder } from '@src/access/daos/daoMechQuarantineOrder';
import type { MechInvocationOutcome } from '@src/domain.objects/mech/MechInvocationOutcome';
import type { MechLedgerCheck } from '@src/domain.operations/mech/ledger/setMechLedgerRecord';
import { getAllMechQuarantineOrdersInReach } from '@src/domain.operations/mech/quarantine/getAllMechQuarantineOrdersInReach';
import { withDiskRefusalAsNull } from '@src/infra/filesystem/withDiskRefusalAsNull';

import { asMechInvocationToldText } from './asMechInvocationToldText';
import type { MechGateTrigg } from './gate/asMechGateArgs';
import { setMechInvocationUnwatched } from './setMechInvocationUnwatched';

/**
 * .what = turn an invocation away where a quarantine is in its reach, with no gate here to do it: counted, on
 *   record, and told of; null where none is
 * .why = a marker binds with no kernel's help (`[i009]`). a call and a hook both ask it here
 */
export const setMechInvocationTurnedAway = (
  input: {
    skill: string;
    trigg: MechGateTrigg;
    clone: string | null;
    now: IsoTimeStamp;
  },
  context: { tree: { tree: string; tree8: string }; runtime: string | null },
): {
  outcome: MechInvocationOutcome;
  said: string;
  check: MechLedgerCheck;
} | null => {
  const { skill, clone, now } = input;
  const { tree, runtime } = context;
  const trigg = input.trigg.kind === 'call' ? 'call' : input.trigg.address;
  const [marker] = getAllMechQuarantineOrdersInReach(
    { skill, trigg, clone },
    { tree: tree.tree, runtime },
  );
  if (!marker) return null;

  if (marker.reach)
    withDiskRefusalAsNull(() =>
      daoMechQuarantineOrder.refused.append({
        place: marker.place,
        reach: marker.reach ?? { skill, trigg, clone: null },
      }),
    );
  const outcome = {
    watch: 'unwatched',
    how: 'refused',
    cause: 'quarantined',
  } as const;
  const { check } = setMechInvocationUnwatched(
    {
      skill,
      trigg: input.trigg,
      clone,
      outcome,
      wall: null,
      unkept: [],
      text: null,
      now,
    },
    context,
  );
  const said = asMechInvocationToldText(
    { skill, trigg, clone, outcome, now },
    { tree: tree.tree, runtime },
  );
  return { outcome, said: said ?? '', check };
};
