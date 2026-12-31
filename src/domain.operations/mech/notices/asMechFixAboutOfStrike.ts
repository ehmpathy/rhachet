import type { MechBudgetStrike } from '@src/domain.objects/mech/MechBudgetStrike';
import type { MechFixAbout } from '@src/domain.operations/mech/invocation/asMechFixLines';

/**
 * .what = a strike → what its cure is about
 * .why = whoever is told of it later than its invoker was is told the same cure
 *
 * .note = a strike has the first words of what was left, and not whether that listened
 */
export const asMechFixAboutOfStrike = (input: {
  strike: MechBudgetStrike;
}): MechFixAbout => {
  const { strike } = input;
  return strike.kind === 'orphan'
    ? { kind: 'orphan', left: 'process' }
    : { kind: 'key', key: strike.key, from: strike.limit.from };
};
