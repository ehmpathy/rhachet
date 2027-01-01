import { BRAIN_DIR_AMBIENT_AGENT } from './constants';

const AMBIENT_AGENT_DESCRIPTION =
  "the main session's own boot (rendered by rhx init). never delegate to it. for an agent of your own, one session: claude --agent <yours>";

/**
 * .what = the agent file: a frontmatter, then the boot body as the prompt
 * .why = a plain session reads this file as its system prompt, so the repo's briefs reach it
 * .note = no `tools` line, so the agent inherits every tool a plain session has. the
 *   description steers every session off delegation to it, and names the flag that brings back an
 *   agent of the human's own for one session
 */
export const asAmbientAgentFileContent = (input: { body: string }): string =>
  [
    '---',
    `name: ${BRAIN_DIR_AMBIENT_AGENT.name}`,
    // a colon and a space inside a plain yaml value is invalid, so the value is a json string (valid yaml)
    `description: ${JSON.stringify(AMBIENT_AGENT_DESCRIPTION)}`,
    '---',
    input.body,
  ].join('\n');
