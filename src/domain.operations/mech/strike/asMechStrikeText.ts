import type { MechBudgetStrike } from '@src/domain.objects/mech/MechBudgetStrike';
import { asMechFigureText } from '@src/domain.operations/mech/invocation/asMechFigureText';

/**
 * .what = one strike in a few words: which key, how much, and of how much
 * .why = a refusal, a list of quarantines, and a stop's notice each name strikes, and name them alike
 */
export const asMechStrikeText = (input: {
  strike: MechBudgetStrike;
}): string => {
  const { strike } = input;
  if (strike.kind === 'orphan')
    return `it left ${strike.left.join(', ') || 'a process'} alive`;
  const limit = `${strike.key} ${strike.limit.value}`;
  if ('killed' in strike)
    return `what it keeps up broke its box's ${limit}, and the kernel ended ${strike.killed} of it`;
  const used = asMechFigureText({ figure: strike.used });
  return strike.kind === 'box'
    ? `what it keeps up reached ${used} of its box's ${limit}`
    : `${used} of ${limit}`;
};
