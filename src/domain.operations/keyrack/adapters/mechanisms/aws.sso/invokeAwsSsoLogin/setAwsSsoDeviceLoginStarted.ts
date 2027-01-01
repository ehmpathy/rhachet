import { MalfunctionError } from 'helpful-errors';
import { addDuration, asIsoTimeStamp, now } from 'iso-time';

import {
  type AwsSsoDeviceLogin,
  daoAwsSsoDeviceLogin,
} from '@src/access/daos/daoAwsSsoDeviceLogin';

import { sdkAwsSsoOidc } from '../sdkAwsSsoOidc';
import { asAwsSsoDeviceRedeemOutcome } from './asAwsSsoDeviceRedeemOutcome';

/**
 * .what = start one device-code login over a claimed slot: register a client, start the device
 *         authorization, and write the record a re-run redeems
 * .why = keyrack makes the calls itself, so no process has to stay alive to wait for the approval
 *
 * .note = the caller owns the slot claim; on any fault the claim is removed, so the next run
 *         starts clean and no half record is left
 * .note = a fresh client per login (F2): a registration is cheap, and a reuse would keep a client
 *         secret on disk past the login it served
 */
export const setAwsSsoDeviceLoginStarted = async (input: {
  profileName: string;
  slot: { target: string; configFile: string | null };
  session: { startUrl: string; region: string; sessionName: string | null };
}): Promise<AwsSsoDeviceLogin> => {
  const paths = daoAwsSsoDeviceLogin.getOnePaths(input.slot);
  try {
    const client = await sdkAwsSsoOidc.setClientRegistration({
      region: input.session.region,
      isSession: input.session.sessionName !== null,
    });
    const device = await sdkAwsSsoOidc.setDeviceAuthorization({
      region: input.session.region,
      startUrl: input.session.startUrl,
      clientId: client.clientId,
      clientSecret: client.clientSecret,
    });
    const startedAt = now();
    const record: AwsSsoDeviceLogin = {
      startedAt,
      expiresAt: asIsoTimeStamp(
        addDuration(startedAt, { seconds: device.expiresInSeconds }),
      ),
      intervalSeconds: device.intervalSeconds,
      askedAt: null,
      verificationUri: device.verificationUri,
      verificationUriComplete: device.verificationUriComplete,
      userCode: device.userCode,
      deviceCode: device.deviceCode,
      clientId: client.clientId,
      clientSecret: client.clientSecret,
      registrationExpiresAt: client.registrationExpiresAt,
      region: input.session.region,
      startUrl: input.session.startUrl,
      sessionName: input.session.sessionName,
    };
    daoAwsSsoDeviceLogin.upsert({ recordPath: paths.record, record });
    return record;
  } catch (error) {
    // drop the claim, so the next run starts clean
    daoAwsSsoDeviceLogin.del(input.slot);
    if (!(error instanceof Error)) throw error;
    const isUnreachable =
      asAwsSsoDeviceRedeemOutcome({ error }) === 'unreachable';
    throw new MalfunctionError(
      isUnreachable
        ? 'aws sso could not be reached to start a device login'
        : 'aws sso refused to start a device login',
      {
        profileName: input.profileName,
        region: input.session.region,
        startUrl: input.session.startUrl,
        hint: isUnreachable
          ? 'check the network to aws, then re-run'
          : 'check the sso_start_url and sso_region of the profile, then re-run',
        cause: error,
      },
    );
  }
};
