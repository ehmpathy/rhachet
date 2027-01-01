import { asDenyList } from './asDenyList';
import { asSettingsRecord } from './asSettingsRecord';
import { asClaudeAgentDenyEntry } from './claudeAgentConstants';

/**
 * .what = the settings without the `agent` key and deny entry of rhachet's, for one actor's name; a
 *         key of a human's stays
 * .why = with no roles there is no boot to deliver, so the keys must go with the file
 */
export const asSettingsWithoutClaudeAgent = (input: {
  settings: Record<string, unknown>;
  name: string;
}): Record<string, unknown> => {
  const { agent, permissions, ...rest } = input.settings;

  // the `agent` key goes only when it is ours
  const agentKept =
    agent === undefined || agent === input.name ? {} : { agent };

  // the deny entry goes; the rest of `permissions` stays, and an empty one is dropped
  if (permissions === undefined) return { ...rest, ...agentKept };

  // a null `permissions` carries no deny entry of ours, so it stays as written, as the add path reads it as empty
  if (permissions === null) return { ...rest, ...agentKept, permissions };
  const { deny, ...permissionsRest } = asSettingsRecord({
    value: permissions,
    at: 'permissions',
  });
  const denyKept = asDenyList({ value: deny ?? [] }).filter(
    (entry) => entry !== asClaudeAgentDenyEntry({ name: input.name }),
  );
  const permissionsAfter = {
    ...permissionsRest,
    ...(denyKept.length > 0 ? { deny: denyKept } : {}),
  };
  return {
    ...rest,
    ...agentKept,
    ...(Object.keys(permissionsAfter).length > 0
      ? { permissions: permissionsAfter }
      : {}),
  };
};
