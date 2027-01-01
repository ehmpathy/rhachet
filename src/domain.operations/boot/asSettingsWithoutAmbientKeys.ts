import { asDenyList } from './asDenyList';
import { asSettingsRecord } from './asSettingsRecord';
import { BRAIN_DIR_AMBIENT_AGENT } from './constants';

/**
 * .what = the settings without rhachet's `agent` key and deny entry; a key of a human's stays
 * .why = with no roles there is no boot to deliver, so the keys must go with the file
 */
export const asSettingsWithoutAmbientKeys = (input: {
  settings: Record<string, unknown>;
}): Record<string, unknown> => {
  const { agent, permissions, ...rest } = input.settings;

  // the `agent` key goes only when it is ours
  const agentKept =
    agent === undefined || agent === BRAIN_DIR_AMBIENT_AGENT.name
      ? {}
      : { agent };

  // the deny entry goes; the rest of `permissions` stays, and an empty one is dropped
  if (permissions === undefined) return { ...rest, ...agentKept };

  // a null `permissions` carries no deny entry of ours, so it stays as written, as the add path reads it as empty
  if (permissions === null) return { ...rest, ...agentKept, permissions };
  const { deny, ...permissionsRest } = asSettingsRecord({
    value: permissions,
    at: 'permissions',
  });
  const denyKept = asDenyList({ value: deny ?? [] }).filter(
    (entry) => entry !== BRAIN_DIR_AMBIENT_AGENT.denyEntry,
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
