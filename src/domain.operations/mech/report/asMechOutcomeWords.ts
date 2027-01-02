import type { MechInvocationOutcome } from '@src/domain.objects/mech/MechInvocationOutcome';

/**
 * .what = how an invocation went, in the few words that a line has room for; none where it simply ended well
 */
export const asMechOutcomeWords = (input: {
  outcome: MechInvocationOutcome;
}): string[] => {
  const { outcome } = input;
  if (outcome.how === 'refused') return [`refused, ${outcome.cause}`];
  if (outcome.how === 'cancelled') return [`cancelled, ${outcome.cause}`];
  if (outcome.how !== 'ended') return [outcome.how];
  return [
    ...(outcome.exit === 0 ? [] : [`exit ${outcome.exit}`]),
    ...(outcome.loss === null ? [] : [outcome.loss]),
  ];
};
