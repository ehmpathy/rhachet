import { MalfunctionError } from 'helpful-errors';
import { asIsoTimeStamp, type IsoTimeStamp } from 'iso-time';

import {
  AWS_SSO_OIDC_CONNECT_TIMEOUT_MS,
  AWS_SSO_OIDC_REQUEST_TIMEOUT_MS,
} from './invokeAwsSsoLogin/awsSsoLoginBounds';

/**
 * .what = the three aws sso-oidc calls a device-code login makes
 * .why = keyrack makes them itself, so it keeps the device code and can redeem it on a re-run;
 *        no `aws sso login` process has to stay alive to wait for the approval
 *
 * .note = the sdk is loaded inside each call, so no cli command pays its import unless it logs in
 *         (rule.require.thinnest-import-path)
 * .note = the endpoint follows `AWS_ENDPOINT_URL_SSO_OIDC` when set, as every aws sdk does; a test
 *         points it at a local stub
 * .note = these calls are unsigned: they need no aws credentials, only the region of the sso
 */
const getOneClient = async (input: { region: string }) => {
  const { SSOOIDCClient } = await import('@aws-sdk/client-sso-oidc');
  return new SSOOIDCClient({
    region: input.region,
    // one attempt per ask: the re-run is the retry, and an sdk retry would stretch one ask past
    // the bound a peer judges a redeem claim by (AWS_SSO_DEVICE_REDEEM_CLAIM_STALE_MS)
    maxAttempts: 1,
    // a black-holed network must not hang an unlock; each ask gives up in bounded time
    requestHandler: {
      connectionTimeout: AWS_SSO_OIDC_CONNECT_TIMEOUT_MS,
      requestTimeout: AWS_SSO_OIDC_REQUEST_TIMEOUT_MS,
    },
  });
};

/**
 * .what = register a public client with sso-oidc
 * .why = the device flow and the token file both need a client id and secret; aws registers a fresh
 *        one per call, so this is an intrinsic append — keyrack calls it only to start a login
 */
const setClientRegistration = async (input: {
  region: string;
  isSession: boolean;
}): Promise<{
  clientId: string;
  clientSecret: string;
  registrationExpiresAt: IsoTimeStamp;
}> => {
  const { RegisterClientCommand } = await import('@aws-sdk/client-sso-oidc');
  const client = await getOneClient(input);
  const result = await client.send(
    new RegisterClientCommand({
      clientName: 'rhachet-keyrack',
      clientType: 'public',
      // an sso-session login gets a refresh token, as `aws sso login` asks for one
      ...(input.isSession
        ? {
            scopes: ['sso:account:access'],
            grantTypes: [
              'urn:ietf:params:oauth:grant-type:device_code',
              'refresh_token',
            ],
          }
        : {}),
    }),
  );
  if (!result.clientId || !result.clientSecret || !result.clientSecretExpiresAt)
    return MalfunctionError.throw(
      'sso-oidc RegisterClient answered with no client',
      { region: input.region },
    );
  return {
    clientId: result.clientId,
    clientSecret: result.clientSecret,
    registrationExpiresAt: asIsoTimeStamp(
      new Date(result.clientSecretExpiresAt * 1000),
    ),
  };
};

/**
 * .what = start one device authorization
 * .why = it yields the link and the code the sponsor approves, and the device code a re-run redeems
 */
const setDeviceAuthorization = async (input: {
  region: string;
  startUrl: string;
  clientId: string;
  clientSecret: string;
}): Promise<{
  deviceCode: string;
  userCode: string;
  verificationUri: string;
  verificationUriComplete: string;
  expiresInSeconds: number;
  intervalSeconds: number;
}> => {
  const { StartDeviceAuthorizationCommand } = await import(
    '@aws-sdk/client-sso-oidc'
  );
  const client = await getOneClient(input);
  const result = await client.send(
    new StartDeviceAuthorizationCommand({
      clientId: input.clientId,
      clientSecret: input.clientSecret,
      startUrl: input.startUrl,
    }),
  );
  if (
    !result.deviceCode ||
    !result.userCode ||
    !result.verificationUri ||
    !result.verificationUriComplete ||
    !result.expiresIn
  )
    return MalfunctionError.throw(
      'sso-oidc StartDeviceAuthorization answered with no code',
      { region: input.region, startUrl: input.startUrl },
    );
  return {
    deviceCode: result.deviceCode,
    userCode: result.userCode,
    verificationUri: result.verificationUri,
    verificationUriComplete: result.verificationUriComplete,
    expiresInSeconds: result.expiresIn,
    // RFC 8628 §3.2: the interval defaults to 5s when aws omits it
    intervalSeconds: result.interval ?? 5,
  };
};

/**
 * .what = ask aws, once, for the token of a device code
 * .why = the re-run redeems; an unapproved code, a slow down, an expiry, or a decline comes back as
 *        a thrown exception, which the caller casts via `asAwsSsoDeviceRedeemOutcome`
 */
const getOneToken = async (input: {
  region: string;
  clientId: string;
  clientSecret: string;
  deviceCode: string;
}): Promise<{
  accessToken: string;
  expiresInSeconds: number;
  refreshToken: string | null;
}> => {
  const { CreateTokenCommand } = await import('@aws-sdk/client-sso-oidc');
  const client = await getOneClient(input);
  const result = await client.send(
    new CreateTokenCommand({
      clientId: input.clientId,
      clientSecret: input.clientSecret,
      deviceCode: input.deviceCode,
      grantType: 'urn:ietf:params:oauth:grant-type:device_code',
    }),
  );
  if (!result.accessToken || !result.expiresIn)
    return MalfunctionError.throw(
      'sso-oidc CreateToken answered with no token',
      {
        region: input.region,
      },
    );
  return {
    accessToken: result.accessToken,
    expiresInSeconds: result.expiresIn,
    refreshToken: result.refreshToken ?? null,
  };
};

export const sdkAwsSsoOidc = {
  setClientRegistration,
  setDeviceAuthorization,
  getOneToken,
};
