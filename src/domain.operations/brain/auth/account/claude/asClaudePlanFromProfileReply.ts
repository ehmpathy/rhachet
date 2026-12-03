/**
 * .what = the plan a claude profile reply names (e.g. `claude_max`), or null when it names none
 * .why = `set` shows the plan beside the email and org (case=1)
 * .note = read from `organization.organization_type`, measured on a real seat (spike, 2026-11-23)
 */
export const asClaudePlanFromProfileReply = (input: {
  json: unknown;
}): string | null => {
  const json = (input.json ?? {}) as {
    organization?: { organization_type?: unknown };
  }; // external json, narrowed below
  const plan = json.organization?.organization_type;
  return typeof plan === 'string' && plan.length > 0 ? plan : null;
};
