import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import { asAwsSsoTokenCacheContent } from './asAwsSsoTokenCacheContent';

const BASE = {
  startUrl: 'https://acme.awsapps.com/start',
  region: 'us-east-1',
  accessToken: 'token-sentinel',
  expiresAt: asIsoTimeStamp('2027-01-01T18:00:00.123Z'),
  clientId: 'client-id-sentinel',
  clientSecret: 'client-secret-sentinel',
  registrationExpiresAt: asIsoTimeStamp('2027-04-01T10:00:00.000Z'),
} as const;

describe('asAwsSsoTokenCacheContent', () => {
  given('[case1] a token with a refresh token', () => {
    when('[t0] the body is cast', () => {
      const parsed = JSON.parse(
        asAwsSsoTokenCacheContent({
          ...BASE,
          refreshToken: 'refresh-sentinel',
        }),
      );
      then('it carries every field the aws cli writes', () => {
        expect(parsed).toEqual({
          startUrl: 'https://acme.awsapps.com/start',
          region: 'us-east-1',
          accessToken: 'token-sentinel',
          expiresAt: '2027-01-01T18:00:00Z',
          clientId: 'client-id-sentinel',
          clientSecret: 'client-secret-sentinel',
          registrationExpiresAt: '2027-04-01T10:00:00Z',
          refreshToken: 'refresh-sentinel',
        });
      });
    });
  });

  given('[case2] a token with no refresh token', () => {
    when('[t0] the body is cast', () => {
      const parsed = JSON.parse(
        asAwsSsoTokenCacheContent({ ...BASE, refreshToken: null }),
      );
      then('it omits the refresh token, as the aws cli does', () => {
        expect(parsed).not.toHaveProperty('refreshToken');
        expect(parsed.accessToken).toEqual('token-sentinel');
      });
    });
  });
});
