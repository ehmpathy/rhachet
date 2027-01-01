import { asDenyList } from './asDenyList';
import { asSettingsRecord } from './asSettingsRecord';
import { asClaudeAgentDenyEntry } from './claudeAgentConstants';

/**
 * .what = the settings with the `agent` key and the subagent deny set, for one actor's name
 * .why = the key makes the actor's boot file the default for a plain session; the deny removes the
 *        subagent offer
 */
export const asSettingsWithClaudeAgent = (input: {
  settings: Record<string, unknown>;
  name: string;
}): Record<string, unknown> => {
  const permissions = asSettingsRecord({
    value: input.settings.permissions ?? {},
    at: 'permissions',
  });
  const deny = asDenyList({ value: permissions.deny ?? [] });

  // sorted, as the role permission init sorts it: a replay of init then finds the list as it left it
  const denyEntry = asClaudeAgentDenyEntry({ name: input.name });
  const denyAfter = deny.includes(denyEntry)
    ? deny
    : [...deny, denyEntry].sort();
  return {
    ...input.settings,
    agent: input.name,
    permissions: { ...permissions, deny: denyAfter },
  };
};
