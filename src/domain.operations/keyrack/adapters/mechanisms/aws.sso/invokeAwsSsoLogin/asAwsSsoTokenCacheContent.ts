import type { IsoTimeStamp } from 'iso-time';

/**
 * .what = the token file body, in the shape `aws sso login` writes
 * .why = aws does not document the file; botocore, the aws cli, and the js sdk each read these
 *        fields, so keyrack writes exactly these, and a test with the real readers pins them
 *
 * .note = times go out as `YYYY-MM-DDTHH:MM:SSZ`, no fraction, as the aws cli writes them
 *         (`customizations/sso/utils.py`)
 * .note = the client registration rides in the file, so a reader may refresh the token itself
 */
export const asAwsSsoTokenCacheContent = (input: {
  startUrl: string;
  region: string;
  accessToken: string;
  expiresAt: IsoTimeStamp;
  refreshToken: string | null;
  clientId: string;
  clientSecret: string;
  registrationExpiresAt: IsoTimeStamp;
}): string => {
  const asAwsCliTime = (at: IsoTimeStamp): string =>
    `${new Date(at).toISOString().slice(0, 19)}Z`;
  return JSON.stringify({
    startUrl: input.startUrl,
    region: input.region,
    accessToken: input.accessToken,
    expiresAt: asAwsCliTime(input.expiresAt),
    clientId: input.clientId,
    clientSecret: input.clientSecret,
    registrationExpiresAt: asAwsCliTime(input.registrationExpiresAt),
    ...(input.refreshToken ? { refreshToken: input.refreshToken } : {}),
  });
};
