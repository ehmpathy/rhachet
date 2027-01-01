import { asAwsIniSection } from './asAwsIniSection';
import { asAwsIniValue } from './asAwsIniValue';

/**
 * .what = cast a profile into the sso login it shares a token with
 * .why = `aws sso login` fills a token cache keyed by the sso session, not the profile;
 *        two profiles on one session share one login, so they must share one in-flight
 *        record, or each mints its own code for the same human to approve twice
 *
 * .note = a v2 profile names its `sso_session`; a v1 profile carries its `sso_start_url`
 *         inline; a profile with neither (or one absent from the config) keys by its own name
 */
export const asAwsSsoLoginTarget = (input: {
  configContent: string;
  profileName: string;
}): string => {
  const section = asAwsIniSection({
    content: input.configContent,
    header: `[profile ${input.profileName}]`,
  });

  // v2: the profile names a shared sso-session
  const sessionName = section
    ? asAwsIniValue({ section, key: 'sso_session' })
    : null;
  if (sessionName) return `sso-session:${sessionName}`;

  // v1: the profile carries its start url inline
  const startUrl = section
    ? asAwsIniValue({ section, key: 'sso_start_url' })
    : null;
  if (startUrl) return `sso-start-url:${startUrl}`;

  // neither: the profile is its own target
  return `profile:${input.profileName}`;
};
