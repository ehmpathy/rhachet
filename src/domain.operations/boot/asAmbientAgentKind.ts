/**
 * .what = how the agent file changed: created, upgraded, or unchanged
 * .why = the report names the change; the decode sits here, not in the orchestrator
 */
export const asAmbientAgentKind = (input: {
  contentBefore: string | null;
  content: string;
}): 'CREATED' | 'UPGRADED' | 'UNCHANGED' => {
  if (input.contentBefore === null) return 'CREATED';
  if (input.content === input.contentBefore) return 'UNCHANGED';
  return 'UPGRADED';
};
