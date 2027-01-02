import { asDurationInWords, type IsoDuration } from 'iso-time';

import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';

/**
 * .what = how many strikes a skill has on a trigg by now, of how many, in what span: `strike = 2 of 3 in 1h`
 * .why = whoever reads it sees how near the quarantine is, in the same words a direct call gets
 */
export const asMechStrikeCountText = (input: {
  count: number;
  window: IsoDuration;
}): string => {
  const most = MECH_BUILTIN_LIMITS.strikes.strikes;
  const count =
    input.count > most ? `${input.count}` : `${input.count} of ${most}`;
  return `strike = ${count} in ${asDurationInWords(input.window)}`;
};
