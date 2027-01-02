import { asMechName } from '@src/domain.operations/mech/address/asMechName';
import { asCountText } from '@src/utils/asCountText';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

import type { MechKeeperSeen } from './getAllMechKeepers';
import type { MechKeeperBoxSettled } from './setMechKeeperBoxSettledWithinLock';

/**
 * .what = what a `keepers del` did, in words: what ended, what can start it again, and what it found first
 * .why = one that had naught up ends well too, so whoever asked twice has to read that the second did naught
 */
export const asMechKeeperDelNodes = (input: {
  skill: string;

  /** its box, as it was before */
  before: Pick<MechKeeperSeen['box'], 'kind'>;
  settled: {
    faults: MechKeeperBoxSettled['faults'];
    breaches: Pick<MechKeeperBoxSettled['breaches'][number], 'kind'>[];
  } | null;
}): TreeNode[] => {
  const { before, settled } = input;
  const name = asMechName({ address: input.skill });
  const strikes = (settled?.breaches ?? []).filter(
    (one) => one.kind === 'strike',
  );
  return [
    before.kind === 'up'
      ? 'ended = all that it kept up'
      : 'ended = none, since naught of it was up',
    ...(settled && settled.faults.length === 0
      ? [`naught else can start it meanwhile · rhx ${name} does`]
      : []),
    ...(strikes.length > 0
      ? [
          {
            text: `${asCountText({ count: strikes.length, of: 'strike' })} first, for what broke in it since anyone looked`,
            below: [`rhx roles mech ledger --skill ${name}`],
          },
        ]
      : []),
    ...(settled && settled.faults.length > 0
      ? [
          {
            text: '👉 it may come back, since not all was done',
            below: settled.faults,
          },
        ]
      : []),
  ];
};
