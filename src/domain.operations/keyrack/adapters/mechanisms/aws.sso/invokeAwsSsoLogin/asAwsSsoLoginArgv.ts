/**
 * .what = the `aws` argv for one login, by the flow this box can do
 * .why = a box that can open a browser keeps the cli's default flow (pkce); any other box asks
 *        for a device code a human approves elsewhere (F1)
 */
export const asAwsSsoLoginArgv = (input: {
  profileName: string;
  flow: 'browser' | 'device-code';
}): string[] =>
  input.flow === 'browser'
    ? ['sso', 'login', '--profile', input.profileName]
    : [
        'sso',
        'login',
        '--profile',
        input.profileName,
        '--use-device-code',
        '--no-browser',
      ];
