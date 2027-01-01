import type { MechQuarantineMarker } from '@src/access/daos/daoMechQuarantineOrder';
import { asMechName } from '@src/domain.operations/mech/address/asMechName';
import { asMechToldText } from '@src/domain.operations/mech/text/asMechToldText';
import { asCountText } from '@src/utils/asCountText';

/**
 * .what = what an invocation of a keeper is told that ended because its box was shut, with no breach in it
 * .why = someone else chose that, so it says who, and what starts it again (F333)
 */
export const asMechKeeperShutText = (input: {
  skill: string;
  trigg: string;

  /** the quarantine that shut it; null where a `keepers del` or an init did */
  marker: MechQuarantineMarker | null;
}): string => {
  const { skill, trigg, marker } = input;
  const name = asMechName({ address: skill });
  const grounds = marker?.order?.grounds ?? null;
  return asMechToldText({
    head: `✋ ConstraintError: ${name} was interrupted, since its box was shut`,
    skill,
    trigg,
    nodes: [
      `shut by = ${marker ? 'a quarantine' : 'keepers del, or an init that found it gone'}`,
      ...(grounds
        ? [
            `reason = ${'reason' in grounds ? grounds.reason : asCountText({ count: grounds.strikes.length, of: 'strike' })}`,
          ]
        : []),
      'strike = none',
      marker
        ? 'solve = see it with rhx roles mech quarantine get'
        : `solve = run ${name} again, and it starts in a new box`,
    ],
  });
};
