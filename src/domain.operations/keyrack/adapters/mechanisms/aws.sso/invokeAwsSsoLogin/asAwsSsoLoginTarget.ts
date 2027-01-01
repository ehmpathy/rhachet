import { asAwsSsoDeviceLoginSession } from './asAwsSsoDeviceLoginSession';

/**
 * .what = cast a profile into the sso login it shares a token with
 * .why = `aws sso login` fills a token cache keyed by the sso session, not the profile;
 *        two profiles on one session share one login, so they must share one in-flight
 *        record, or each mints its own code for the same human to approve twice
 *
 * .note = the target derives from the same session parse the token path does
 *         (`asAwsSsoDeviceLoginSession`), so one slot keys one token file by construction:
 *         a v2 profile keys by its `sso_session`, a v1 profile by its inline `sso_start_url`
 * .note = a profile that is no sso profile keyrack can log in keys by its own name
 */
export const asAwsSsoLoginTarget = (input: {
  configContent: string;
  profileName: string;
}): string => {
  const session = asAwsSsoDeviceLoginSession(input);
  if (!session) return `profile:${input.profileName}`;
  if (session.sessionName) return `sso-session:${session.sessionName}`;
  return `sso-start-url:${session.startUrl}`;
};
