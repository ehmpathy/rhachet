/**
 * .what = the words that say how far one consumer lags its intake
 * .why = the summary names each consumer's lag in one phrase: never read, behind, or caught up
 */
export const asCloneExchangeIntakeConsumerLagText = (input: {
  consumer: { cursor: { through: string | null }; behind: number };
}): string => {
  const { cursor, behind } = input.consumer;
  if (!cursor.through)
    return `none yet · ${behind} to hand off at the next stop`;
  if (behind) return `${behind} behind`;
  return 'caught up';
};
