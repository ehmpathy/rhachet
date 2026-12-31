import { homedir } from 'node:os';
import { join } from 'node:path';

/**
 * .what = the aws config path a login resolves in, as the aws cli resolves it
 * .why = the target is read from this file and the in-flight slot is keyed by it; one resolver
 *        keeps the two in step, so a record is shared only where the token cache is shared
 *
 * .note = an explicit file, else `AWS_CONFIG_FILE`, else `~/.aws/config`
 */
export const getOneAwsSsoLoginConfigPath = (input: {
  configFile: string | null;
}): string =>
  input.configFile ??
  process.env['AWS_CONFIG_FILE'] ??
  join(homedir(), '.aws', 'config');
