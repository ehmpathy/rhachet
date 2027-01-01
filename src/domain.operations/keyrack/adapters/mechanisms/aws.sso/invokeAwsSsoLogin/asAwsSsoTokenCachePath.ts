import { createHash } from 'node:crypto';
import { join } from 'node:path';

/**
 * .what = the path of the token file the aws cli and the sdks read for an sso session
 * .why = keyrack writes the token there, so every reader takes a device-code login as if
 *        `aws sso login` had run
 *
 * .note = the file is named by the sha1 of the sso-session name for a v2 profile, and of the
 *         start url for a v1 profile (botocore `SSOTokenLoader._generate_cache_key`)
 */
export const asAwsSsoTokenCachePath = (input: {
  homeDir: string;
  sessionName: string | null;
  startUrl: string;
}): string => {
  const keyed = input.sessionName ?? input.startUrl;
  const name = createHash('sha1').update(keyed).digest('hex');
  return join(input.homeDir, '.aws', 'sso', 'cache', `${name}.json`);
};
