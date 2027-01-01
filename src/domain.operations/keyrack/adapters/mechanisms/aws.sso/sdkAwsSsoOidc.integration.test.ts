import { getError, given, then, useBeforeAll, when } from 'test-fns';

import { genAwsSsoOidcStub } from '@src/.test/infra/genAwsSsoOidcStub';
import { setProcessEnvVar } from '@src/.test/infra/setProcessEnvVar';

import { asAwsSsoDeviceRedeemOutcome } from './invokeAwsSsoLogin/asAwsSsoDeviceRedeemOutcome';
import { sdkAwsSsoOidc } from './sdkAwsSsoOidc';

/**
 * .what = proves the real sso-oidc sdk, pointed at a local stub by `AWS_ENDPOINT_URL_SSO_OIDC`,
 *         registers, starts a device authorization, and redeems — and that each unredeemable
 *         answer casts to the outcome the re-run acts on
 * .why = every device-code test above this one rests on the endpoint override and on the exception
 *        names; an sdk bump that drops either trips here, loud and local
 */
describe('sdkAwsSsoOidc', () => {
  const scene = useBeforeAll(async () => {
    const stub = await genAwsSsoOidcStub();
    const endpointBefore = process.env.AWS_ENDPOINT_URL_SSO_OIDC;
    setProcessEnvVar({
      name: 'AWS_ENDPOINT_URL_SSO_OIDC',
      value: stub.endpoint,
    });
    return { stub, endpointBefore };
  });
  afterAll(async () => {
    setProcessEnvVar({
      name: 'AWS_ENDPOINT_URL_SSO_OIDC',
      value: scene.endpointBefore,
    });
    await scene.stub.close();
  });

  given('[case1] a login to start', () => {
    when('[t0] a client is registered for an sso session', () => {
      then('it yields the client, and asks for a refresh token', async () => {
        const result = await sdkAwsSsoOidc.setClientRegistration({
          region: 'us-east-1',
          isSession: true,
        });
        expect(result.clientId).toEqual(scene.stub.sentinels.clientId);
        expect(result.clientSecret).toEqual(scene.stub.sentinels.clientSecret);
        expect(Date.parse(result.registrationExpiresAt)).toBeGreaterThan(
          Date.now(),
        );
        const call = scene.stub.calls.find(
          (each) => each.path === '/client/register',
        );
        expect(call?.body.grantTypes).toContain('refresh_token');
      });
    });

    when('[t1] a device authorization is started', () => {
      then('it yields the link, the code, and the device code', async () => {
        const result = await sdkAwsSsoOidc.setDeviceAuthorization({
          region: 'us-east-1',
          startUrl: 'https://acme.awsapps.com/start',
          clientId: scene.stub.sentinels.clientId,
          clientSecret: scene.stub.sentinels.clientSecret,
        });
        expect(result).toEqual({
          deviceCode: scene.stub.sentinels.deviceCode,
          userCode: scene.stub.sentinels.userCode,
          verificationUri: scene.stub.sentinels.verificationUri,
          verificationUriComplete: `${scene.stub.sentinels.verificationUri}?user_code=${scene.stub.sentinels.userCode}`,
          expiresInSeconds: 600,
          intervalSeconds: 1,
        });
      });
    });
  });

  given('[case2] a device code to redeem', () => {
    const redeem = () =>
      sdkAwsSsoOidc.getOneToken({
        region: 'us-east-1',
        clientId: scene.stub.sentinels.clientId,
        clientSecret: scene.stub.sentinels.clientSecret,
        deviceCode: scene.stub.sentinels.deviceCode,
      });

    when('[t0] the sponsor has approved', () => {
      then('it yields the token', async () => {
        scene.stub.setTokenAnswers([
          {
            accessToken: 'token-sentinel',
            expiresInSeconds: 28800,
            refreshToken: 'refresh-sentinel',
          },
        ]);
        expect(await redeem()).toEqual({
          accessToken: 'token-sentinel',
          expiresInSeconds: 28800,
          refreshToken: 'refresh-sentinel',
        });
      });
    });

    const TEST_CASES = [
      { answer: 'unapproved', expected: 'unapproved' },
      { answer: 'slowed', expected: 'slowed' },
      { answer: 'expired', expected: 'expired' },
      { answer: 'declined', expected: 'declined' },
      { answer: 'unregistered', expected: 'unregistered' },
      { answer: 'faulted', expected: 'unreachable' },
    ] as const;

    TEST_CASES.forEach((thisCase) =>
      when(`[t1] aws answers ${thisCase.answer}`, () => {
        then(`the thrown answer casts to ${thisCase.expected}`, async () => {
          scene.stub.setTokenAnswers([thisCase.answer]);
          const error = await getError(redeem());
          expect(asAwsSsoDeviceRedeemOutcome({ error })).toEqual(
            thisCase.expected,
          );
        });
      }),
    );
  });

  given('[case4] aws faults on a redeem', () => {
    when('[t0] the token is asked for', () => {
      then(
        'aws is asked once, never retried, so one ask stays inside the redeem claim bound',
        async () => {
          scene.stub.setTokenAnswers(['faulted']);
          const before = scene.stub.calls.filter(
            (each) => each.path === '/token',
          ).length;
          await getError(
            sdkAwsSsoOidc.getOneToken({
              region: 'us-east-1',
              clientId: scene.stub.sentinels.clientId,
              clientSecret: scene.stub.sentinels.clientSecret,
              deviceCode: scene.stub.sentinels.deviceCode,
            }),
          );
          const after = scene.stub.calls.filter(
            (each) => each.path === '/token',
          ).length;
          expect(after - before).toEqual(1);
        },
      );
    });
  });

  given('[case3] no sso-oidc answers at all', () => {
    when('[t0] a redeem is asked of a closed port', () => {
      then('the thrown answer casts to unreachable', async () => {
        const closed = await genAwsSsoOidcStub();
        await closed.close();
        setProcessEnvVar({
          name: 'AWS_ENDPOINT_URL_SSO_OIDC',
          value: closed.endpoint,
        });
        const error = await getError(
          sdkAwsSsoOidc.getOneToken({
            region: 'us-east-1',
            clientId: 'a',
            clientSecret: 'b',
            deviceCode: 'c',
          }),
        );
        setProcessEnvVar({
          name: 'AWS_ENDPOINT_URL_SSO_OIDC',
          value: scene.stub.endpoint,
        });
        expect(asAwsSsoDeviceRedeemOutcome({ error })).toEqual('unreachable');
      });
    });
  });
});
