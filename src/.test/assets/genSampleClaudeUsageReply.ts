/**
 * .what = a week-plan usage reply in the shape the claude usage endpoint returns, with sample values
 * .why = the usage read suites build the same nested reply → window → grant shape; one fixture keeps
 *   them in step (rule.require.shared-test-fixtures)
 * .note = a week-only plan: `five_hour` is null; grants come from `genSampleClaudeUsageGrant`
 */
export const genSampleClaudeUsageReply = (input: {
  weekUsed: number;
  weekResetsAt: string | null;
  grants?: unknown[];
  sessionResetNow?: boolean;
}) => ({
  five_hour: null,
  seven_day: { utilization: input.weekUsed, resets_at: input.weekResetsAt },
  cedar_ember: {
    eligible: true,
    ineligible_reason: null,
    grants: input.grants ?? [],
  },
  juniper_tide: { eligible: true, available: input.sessionResetNow ?? false },
});
