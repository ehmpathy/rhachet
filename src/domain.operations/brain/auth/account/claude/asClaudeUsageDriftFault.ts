/**
 * .what = the fault label of a usage reply that drifted: the reason, and the keys the reply held
 * .why = a drift reads apart from an outage wherever the unreadable row is shown, and a defect
 *   report carries the keys that name what drifted
 */
export const asClaudeUsageDriftFault = (input: {
  drift: { reason: string; keys: string[] };
}): { kind: 'drift'; detail: string } => ({
  kind: 'drift',
  detail: `${input.drift.reason}; keys = ${input.drift.keys.join(',') || 'none'}`,
});
