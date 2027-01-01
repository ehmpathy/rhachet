import { asAwsIniSection } from './asAwsIniSection';
import { asAwsIniValue } from './asAwsIniValue';

/** the scope `aws sso login` registers a session client with, when the session names none */
const AWS_SSO_SCOPES_DEFAULT = ['sso:account:access'];

/**
 * .what = the sso session a profile signs into: where to log in, and the token file it fills
 */
export type AwsSsoDeviceLoginSession = {
  startUrl: string;
  region: string;
  /** the `[sso-session <name>]` a v2 profile names; null for a v1 profile */
  sessionName: string | null;
  /** the scopes a v2 session registers its client with; null for a v1 profile, which sends none */
  scopes: string[] | null;
};

/**
 * .what = the sso session a device-code login signs into, read from the profile's aws config
 * .why = keyrack makes the oidc calls itself, so it needs the start url and the sso region, and
 *        the session name that keys the token file every aws reader looks for
 *
 * .note = a v2 profile names its `[sso-session <name>]`; a v1 profile carries its start url and
 *         region inline, and its token file is keyed by the start url (`sessionName: null`)
 * .note = a v2 session registers with its `sso_registration_scopes`, comma separated, as the aws
 *         cli reads them; absent, the cli's own default
 * .returns null when the profile is not an sso profile, or names a session the config lacks
 */
export const asAwsSsoDeviceLoginSession = (input: {
  configContent: string;
  profileName: string;
}): AwsSsoDeviceLoginSession | null => {
  const profile = asAwsIniSection({
    content: input.configContent,
    header: `[profile ${input.profileName}]`,
  });
  if (!profile) return null;

  // the start url and region live in the named sso-session (v2), or in the profile itself (v1)
  const sessionName =
    asAwsIniValue({ section: profile, key: 'sso_session' }) || null;
  const ssoSection = sessionName
    ? asAwsIniSection({
        content: input.configContent,
        header: `[sso-session ${sessionName}]`,
      })
    : profile;
  if (!ssoSection) return null;

  // both are owed; a profile or session that lacks either is no sso profile keyrack can log in
  const startUrl = asAwsIniValue({ section: ssoSection, key: 'sso_start_url' });
  const region = asAwsIniValue({ section: ssoSection, key: 'sso_region' });
  if (!startUrl || !region) return null;

  // a v1 profile registers with no scopes, as the aws cli does
  const scopes = sessionName
    ? asAwsSsoRegistrationScopes({
        value: asAwsIniValue({
          section: ssoSection,
          key: 'sso_registration_scopes',
        }),
      })
    : null;
  return { startUrl, region, sessionName, scopes };
};

/**
 * .what = the scopes a `sso_registration_scopes` value names, or the cli's default when it names none
 */
const asAwsSsoRegistrationScopes = (input: {
  value: string | null;
}): string[] => {
  const scopes = (input.value ?? '')
    .trim()
    .split(/\s*,\s*/)
    .filter((scope) => scope.length > 0);
  return scopes.length > 0 ? scopes : AWS_SSO_SCOPES_DEFAULT;
};
