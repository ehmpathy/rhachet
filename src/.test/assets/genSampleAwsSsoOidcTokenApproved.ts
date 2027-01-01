import type { AwsSsoOidcStubTokenAnswer } from '@src/.test/infra/genAwsSsoOidcStub';

/**
 * .what = an approved sso token, as the oidc stub issues it
 * .why = the device suites and the blackbox cases each queue an approval; one sample keeps the
 *        sentinel that a test asserts never prints the same in all of them
 */
export const genSampleAwsSsoOidcTokenApproved =
  (): AwsSsoOidcStubTokenAnswer => ({
    accessToken: 'stub-access-token-sentinel',
    expiresIn: { hours: 8 },
    refreshToken: null,
  });
