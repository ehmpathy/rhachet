/**
 * .what = claude's own file format for an agent: the dir it reads, the description an actor's
 *         boot file carries, and the deny entry that keeps it off the subagent list
 * .why = "agent" is claude's word for this format, and it stays in this file and the ops beside it;
 *        the name inside each comes from the actor (`asClaudeAgentName`), never from a constant
 */
export const CLAUDE_AGENT_DIR = 'agents';

/**
 * .note = the marker `(rendered by rhx init)` is how a file of ours is told from a human's:
 *   an `agents/<name>.md` without it is never written over (`setClaudeAgentFileOfActor`)
 */
export const CLAUDE_AGENT_RENDERED_MARKER = '(rendered by rhx init)';

export const CLAUDE_AGENT_DESCRIPTION = `the main session's own boot ${CLAUDE_AGENT_RENDERED_MARKER}. never delegate to it. for an agent of your own, one session: claude --agent <yours>`;

/**
 * .what = the vendor's `Agent(<name>)` permission form, for `permissions.deny`
 */
export const asClaudeAgentDenyEntry = (input: { name: string }): string =>
  `Agent(${input.name})`;
