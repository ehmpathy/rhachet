import { CLAUDE_AGENT_DESCRIPTION } from './claudeAgentConstants';

/**
 * .what = an actor's boot, in claude's agent format: a frontmatter, then the boot body as the prompt
 * .why = a plain session reads this file as its system prompt, so the actor's briefs reach it
 * .note = no `tools` line, so the agent inherits every tool a plain session has. the
 *   description steers every session off delegation to it, and names the flag that brings back an
 *   agent of the human's own for one session
 * .note = the name is a json string (valid yaml): a name of digits alone, as a short hash may be,
 *   reads as a number when bare and the agent never boots (measured)
 */
export const asClaudeAgentFileContent = (input: {
  name: string;
  body: string;
}): string =>
  [
    '---',
    `name: ${JSON.stringify(input.name)}`,
    // a colon and a space inside a plain yaml value is invalid, so the value is a json string (valid yaml)
    `description: ${JSON.stringify(CLAUDE_AGENT_DESCRIPTION)}`,
    '---',
    input.body,
  ].join('\n');
