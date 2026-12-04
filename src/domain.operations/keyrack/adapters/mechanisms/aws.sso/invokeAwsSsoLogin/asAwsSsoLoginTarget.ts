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
  const section = asIniSection({
    content: input.configContent,
    header: `[profile ${input.profileName}]`,
  });

  // v2: the profile names a shared sso-session
  const sessionName = section
    ? asIniValue({ section, key: 'sso_session' })
    : null;
  if (sessionName) return `sso-session:${sessionName}`;

  // v1: the profile carries its start url inline
  const startUrl = section
    ? asIniValue({ section, key: 'sso_start_url' })
    : null;
  if (startUrl) return `sso-start-url:${startUrl}`;

  // neither: the profile is its own target
  return `profile:${input.profileName}`;
};

/**
 * .what = the body of one ini section, from its header to the next header
 */
const asIniSection = (input: {
  content: string;
  header: string;
}): string | null => {
  const lines = input.content.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === input.header);
  if (start === -1) return null;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.trim().startsWith('['));
  return (end === -1 ? rest : rest.slice(0, end)).join('\n');
};

/**
 * .what = the value of one key within an ini section body, or null when absent or blank
 */
const asIniValue = (input: { section: string; key: string }): string | null => {
  const line = input.section
    .split('\n')
    .map((each) => each.trim())
    .find((each) => each.split('=')[0]?.trim() === input.key);

  // a key line with no `=` carries no value; never read the key's own name as one
  if (!line?.includes('=')) return null;
  const value = line.slice(line.indexOf('=') + 1).trim();
  return value ? value : null;
};
