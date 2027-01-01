import { asAwsIniSection } from './asAwsIniSection';
import { asAwsIniValue } from './asAwsIniValue';

/**
 * .what = the sso session a device-code login signs into, read from the profile's aws config
 * .why = keyrack makes the oidc calls itself, so it needs the start url and the sso region, and
 *        the session name that keys the token file every aws reader looks for
 *
 * .note = a v2 profile names its `[sso-session <name>]`; a v1 profile carries its start url and
 *         region inline, and its token file is keyed by the start url (`sessionName: null`)
 * .returns null when the profile is not an sso profile, or names a session the config lacks
 */
export const asAwsSsoDeviceLoginSession = (input: {
  configContent: string;
  profileName: string;
}): { startUrl: string; region: string; sessionName: string | null } | null => {
  const profile = asAwsIniSection({
    content: input.configContent,
    header: `[profile ${input.profileName}]`,
  });
  if (!profile) return null;

  // v2: the start url and region live in the named sso-session
  const sessionName = asAwsIniValue({ section: profile, key: 'sso_session' });
  if (sessionName) {
    const session = asAwsIniSection({
      content: input.configContent,
      header: `[sso-session ${sessionName}]`,
    });
    const startUrl = session
      ? asAwsIniValue({ section: session, key: 'sso_start_url' })
      : null;
    const region = session
      ? asAwsIniValue({ section: session, key: 'sso_region' })
      : null;
    if (!startUrl || !region) return null;
    return { startUrl, region, sessionName };
  }

  // v1: the start url and region live in the profile itself
  const startUrl = asAwsIniValue({ section: profile, key: 'sso_start_url' });
  const region = asAwsIniValue({ section: profile, key: 'sso_region' });
  if (!startUrl || !region) return null;
  return { startUrl, region, sessionName: null };
};
