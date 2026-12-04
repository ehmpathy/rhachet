import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';

import { readFileSync } from 'node:fs';
import { asAwsSsoLoginTarget } from './asAwsSsoLoginTarget';
import { getOneAwsSsoLoginConfigPath } from './getOneAwsSsoLoginConfigPath';

/**
 * .what = read the aws config a login resolves in, and name the sso login the profile shares
 * .why = the in-flight record is keyed by this target, so two profiles on one sso session
 *        share one poller and one code
 *
 * .note = the config path follows the aws cli: an explicit file, else `AWS_CONFIG_FILE`, else
 *         `~/.aws/config`; an absent file keys the profile by its own name
 */
export const getOneAwsSsoLoginTarget = (input: {
  profileName: string;
  configFile: string | null;
}): string => {
  const configPath = getOneAwsSsoLoginConfigPath(input);
  return asAwsSsoLoginTarget({
    configContent: getOneConfigContent({ configPath }),
    profileName: input.profileName,
  });
};

/**
 * .what = the aws config text, or empty when no file is there
 */
const getOneConfigContent = (input: { configPath: string }): string => {
  try {
    return readFileSync(input.configPath, 'utf-8');
  } catch (error) {
    // no config yet: the profile keys by its own name
    if (asErrnoCode({ error }) === 'ENOENT') return '';
    throw error;
  }
};
