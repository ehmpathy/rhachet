import { asAwsSsoLoginArgv } from './asAwsSsoLoginArgv';

/**
 * .what = the `aws` argv a hint asks a human to run by hand, by the flow this box can do
 * .why = a hint runs on the box that printed it: a box that can open a browser keeps the cli's
 *        default flow (pkce); any other box needs the cli's device-code flags (F1)
 *
 * .note = keyrack's own logins never run this: the poller runs the browser argv alone
 *         (`asAwsSsoLoginArgv`), and a device-code login is keyrack's own (#979)
 */
export const asAwsSsoLoginByHandArgv = (input: {
  profileName: string;
  flow: 'browser' | 'device-code';
}): string[] => [
  ...asAwsSsoLoginArgv({ profileName: input.profileName }),
  ...(input.flow === 'device-code'
    ? ['--use-device-code', '--no-browser']
    : []),
];
