/**
 * .what = the `aws` argv for one browser login
 * .why = the aws cli poller runs only the browser flow (pkce), whose callback needs a listener on
 *        this box; a device-code login is keyrack's own, and spawns no aws cli (#979)
 */
export const asAwsSsoLoginArgv = (input: { profileName: string }): string[] => [
  'sso',
  'login',
  '--profile',
  input.profileName,
];
