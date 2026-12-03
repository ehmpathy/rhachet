/**
 * .what = a reset grant in the shape the claude usage endpoint returns, with sample values
 * .why = the reply cast and the usage read both feed grants; one shape keeps them in step
 *   (rule.require.shared-test-fixtures)
 * .note = shape read on a real seat 2026-11-23; labels and ids here are samples
 */
export const genSampleClaudeUsageGrant = (input: {
  resetsLeft: number;
  clears: string[];
  usableNow: boolean;
  useRequiresLimit?: boolean;
  endsAt: string;
}) => ({
  id: `sample-${input.clears.join('-')}-${input.endsAt}`,
  label: 'a sample reset',
  resets_total: input.resetsLeft,
  resets_left: input.resetsLeft,
  ends_at: input.endsAt,
  clears: input.clears,
  paused: false,
  usable_now: input.usableNow,
  use_requires_limit: input.useRequiresLimit ?? false,
  type: 'weekly',
});
