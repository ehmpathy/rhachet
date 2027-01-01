import { MalfunctionError } from 'helpful-errors';
import {
  asIsoTimeStamp,
  type IsoDurationShape,
  type IsoTimeStamp,
} from 'iso-time';

import { genAwsSsoOidcAgents } from './genAwsSsoOidcAgents';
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
 *         points it at a local stub. a caller that must reach one endpoint whatever the env says
 *         names it in the context, which outranks the env
 * .note = these calls are unsigned: they need no aws credentials, only the region of the sso
 */

/** the endpoint a caller names, in place of the sdk's own resolution */
type SdkAwsSsoOidcContext = { endpoint: string };

/** the fix of an answer aws should never send: no caller input caused it, so a re-run is the move */
const HINT_OF_ANSWER_UNSHAPED =
  'aws answered out of its contract; re-run, and report it if it repeats';

/**
 * .what = the sso-oidc client for one region, with one attempt per ask and bounded timeouts
 * .why = each of the three calls below builds its client here, so each ask is bound the same way
 */
const getOneClient = async (
  input: { region: string },
  context?: SdkAwsSsoOidcContext,
) => {
  const { SSOOIDCClient } = await import('@aws-sdk/client-sso-oidc');
  return new SSOOIDCClient({
    region: input.region,
    ...(context ? { endpoint: context.endpoint } : {}),
    // one attempt per ask: the re-run is the retry, and an sdk retry would stretch one ask past
    // the bound a peer judges a device claim by (AWS_SSO_DEVICE_CLAIM_STALE_MS)
    maxAttempts: 1,
    // a black-holed network must not hang an unlock; each ask gives up in bounded time
    // the proxy and ca bundle the aws cli would have honored, which the sdk alone ignores
    requestHandler: {
      connectionTimeout: AWS_SSO_OIDC_CONNECT_TIMEOUT_MS,
      requestTimeout: AWS_SSO_OIDC_REQUEST_TIMEOUT_MS,
      ...genAwsSsoOidcAgents({
        env: process.env,
        node: { version: process.versions.node },
      }),
    },
  });
};

/**
 * .what = register a public client with sso-oidc
 * .why = the device flow and the token file both need a client id and secret; aws registers a fresh
 *        one per call, so this is an intrinsic append — keyrack calls it only to start a login
 */
const setClientRegistration = async (
  input: {
    region: string;
    /** the scopes an sso-session registers with; null for a v1 profile, which sends none */
    scopes: string[] | null;
  },
  context?: SdkAwsSsoOidcContext,
): Promise<{
  clientId: string;
  clientSecret: string;
  registrationExpiresAt: IsoTimeStamp;
}> => {
  const { RegisterClientCommand } = await import('@aws-sdk/client-sso-oidc');
  const client = await getOneClient(input, context);
  const result = await client.send(
    new RegisterClientCommand({
      clientName: 'rhachet-keyrack',
      clientType: 'public',
      // an sso-session login gets a refresh token, as `aws sso login` asks for one
      ...(input.scopes
        ? {
            scopes: input.scopes,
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
      { region: input.region, hint: HINT_OF_ANSWER_UNSHAPED },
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
const setDeviceAuthorization = async (
  input: {
    region: string;
    startUrl: string;
    clientId: string;
    clientSecret: string;
  },
  context?: SdkAwsSsoOidcContext,
): Promise<{
  deviceCode: string;
  userCode: string;
  verificationUri: string;
  verificationUriComplete: string;
  expiresIn: IsoDurationShape;
  interval: IsoDurationShape;
}> => {
  const { StartDeviceAuthorizationCommand } = await import(
    '@aws-sdk/client-sso-oidc'
  );
  const client = await getOneClient(input, context);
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
    !result.expiresIn
  )
    return MalfunctionError.throw(
      'sso-oidc StartDeviceAuthorization answered with no code',
      {
        region: input.region,
        startUrl: input.startUrl,
        hint: HINT_OF_ANSWER_UNSHAPED,
      },
    );
  return {
    deviceCode: result.deviceCode,
    userCode: result.userCode,
    verificationUri: result.verificationUri,
    // the sso-oidc schema marks the prefilled link optional; without it, the plain link serves,
    // since the prompt shows the code beside it for the human to type
    verificationUriComplete:
      result.verificationUriComplete ?? result.verificationUri,
    // the wire counts in seconds; the shape carries its unit
    expiresIn: { seconds: result.expiresIn },
    // RFC 8628 §3.2: the interval defaults to 5s when aws omits it; a count below one second is no
    // interval at all, and the record guard would refuse it, so it takes the default too
    interval: {
      seconds: result.interval && result.interval >= 1 ? result.interval : 5,
    },
  };
};

/**
 * .what = ask aws, once, for the token of a device code
 * .why = the re-run redeems; an unapproved code, a slow down, an expiry, or a decline comes back as
 *        a thrown exception, which the caller casts via `asAwsSsoDeviceRedeemOutcome`
 */
const getOneToken = async (
  input: {
    region: string;
    clientId: string;
    clientSecret: string;
    deviceCode: string;
  },
  context?: SdkAwsSsoOidcContext,
): Promise<{
  accessToken: string;
  expiresIn: IsoDurationShape;
  refreshToken: string | null;
}> => {
  const { CreateTokenCommand } = await import('@aws-sdk/client-sso-oidc');
  const client = await getOneClient(input, context);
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
      { region: input.region, hint: HINT_OF_ANSWER_UNSHAPED },
    );
  return {
    accessToken: result.accessToken,
    expiresIn: { seconds: result.expiresIn },
    refreshToken: result.refreshToken ?? null,
  };
};

export const sdkAwsSsoOidc = {
  setClientRegistration,
  setDeviceAuthorization,
  getOneToken,
};
