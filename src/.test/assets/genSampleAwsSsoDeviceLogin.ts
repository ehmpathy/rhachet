import { asIsoTimeStamp } from 'iso-time';

import type { AwsSsoDeviceLogin } from '@src/access/daos/daoAwsSsoDeviceLogin';

/**
 * .what = a sample device-code login record, as the dao writes it, with any field overridden
 * .why = every suite that reads or writes the record needs a sound one; one shape keeps them in
 *        step with the dao, so a field added to the record breaks here once, not in each suite
 *
 * .note = the secrets are sentinels, so a test can assert they never reach an output
 */
export const genSampleAwsSsoDeviceLogin = (
  input?: Partial<AwsSsoDeviceLogin>,
): AwsSsoDeviceLogin => ({
  startedAt: asIsoTimeStamp('2027-01-01T10:00:00.000Z'),
  expiresAt: asIsoTimeStamp('2027-01-01T10:10:00.000Z'),
  interval: { seconds: 5 },
  askedAt: null,
  verificationUri: 'https://device.sso.us-east-1.amazonaws.com/',
  verificationUriComplete:
    'https://device.sso.us-east-1.amazonaws.com/?user_code=ABCD-EFGH',
  userCode: 'ABCD-EFGH',
  deviceCode: 'device-code-sentinel',
  clientId: 'client-id-sentinel',
  clientSecret: 'client-secret-sentinel',
  registrationExpiresAt: asIsoTimeStamp('2027-04-01T10:00:00.000Z'),
  region: 'us-east-1',
  startUrl: 'https://acme.awsapps.com/start',
  sessionName: 'acme',
  ...input,
});
