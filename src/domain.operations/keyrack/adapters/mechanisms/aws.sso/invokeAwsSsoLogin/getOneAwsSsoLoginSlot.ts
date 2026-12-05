import { getOneAwsSsoLoginConfigPath } from './getOneAwsSsoLoginConfigPath';
import { getOneAwsSsoLoginTarget } from './getOneAwsSsoLoginTarget';

/**
 * .what = the in-flight slot of one profile's sso login: its target and the config it resolves in
 * .why = the record is shared only where the token cache is shared, so the slot keys on the SAME
 *        config path the target was read from
 */
export const getOneAwsSsoLoginSlot = (input: {
  profileName: string;
  configFile: string | null;
}): { target: string; configFile: string } => {
  const configFile = getOneAwsSsoLoginConfigPath(input);
  return {
    target: getOneAwsSsoLoginTarget({
      profileName: input.profileName,
      configFile,
    }),
    configFile,
  };
};
