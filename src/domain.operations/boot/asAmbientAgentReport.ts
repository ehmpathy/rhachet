import { BRAIN_DIR_AMBIENT_AGENT } from './constants';

/**
 * .what = the report lines of the ambient agent, and whether they are news to a human
 * .why = the lines and the news test read one render outcome, so they live beside each other
 * .note = a re-render with new bytes rides along only where the boot.md group prints
 */
export const asAmbientAgentReport = (input: {
  ambientAgent: {
    kind: 'CREATED' | 'UPGRADED' | 'UNCHANGED' | 'DROPPED' | 'ABSENT';
    agentReplaced: string | null;
  };
  isRerenderShown: boolean;
}): { lines: string[]; isNews: boolean } => {
  const { kind, agentReplaced } = input.ambientAgent;

  // the line of the file itself, named where it lands or goes
  const fileLine =
    kind === 'CREATED'
      ? 'created — a plain claude boots from this'
      : kind === 'DROPPED'
        ? 'dropped — no ambient role is left'
        : kind === 'UPGRADED' && input.isRerenderShown
          ? 'upgraded — the boot changed'
          : null;

  // a replaced agent of a human's is never silent; each line stays short, the command alone
  const replacedLines =
    agentReplaced === null
      ? []
      : [
          `agent ${agentReplaced} replaced by ${BRAIN_DIR_AMBIENT_AGENT.name}`,
          'rhachet owns the agent key while roles exist',
          'to use yours for one session, run',
          `claude --agent ${agentReplaced}`,
        ];

  return {
    lines: [...(fileLine === null ? [] : [fileLine]), ...replacedLines],
    isNews: kind === 'CREATED' || kind === 'DROPPED' || agentReplaced !== null,
  };
};
