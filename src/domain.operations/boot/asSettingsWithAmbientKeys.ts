import { asDenyList } from './asDenyList';
import { asSettingsRecord } from './asSettingsRecord';
import { BRAIN_DIR_AMBIENT_AGENT } from './constants';

/**
 * .what = the settings with the `agent` key and the subagent deny set
 * .why = the key makes the ambient agent the default; the deny removes the subagent offer
 */
export const asSettingsWithAmbientKeys = (input: {
  settings: Record<string, unknown>;
}): Record<string, unknown> => {
  const permissions = asSettingsRecord({
    value: input.settings.permissions ?? {},
    at: 'permissions',
  });
  const deny = asDenyList({ value: permissions.deny ?? [] });

  // sorted, as the role permission init sorts it: a replay of init then finds the list as it left it
  const denyAfter = deny.includes(BRAIN_DIR_AMBIENT_AGENT.denyEntry)
    ? deny
    : [...deny, BRAIN_DIR_AMBIENT_AGENT.denyEntry].sort();
  return {
    ...input.settings,
    agent: BRAIN_DIR_AMBIENT_AGENT.name,
    permissions: { ...permissions, deny: denyAfter },
  };
};
