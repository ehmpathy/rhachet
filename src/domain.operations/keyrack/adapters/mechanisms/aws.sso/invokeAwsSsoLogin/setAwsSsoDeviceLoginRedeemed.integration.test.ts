import { MalfunctionError } from 'helpful-errors';
import {
  genTempDir,
  getError,
  given,
  then,
  useBeforeAll,
  when,
} from 'test-fns';

import { genAwsSsoOidcStub } from '@src/.test/infra/genAwsSsoOidcStub';
import { setProcessEnvVar } from '@src/.test/infra/setProcessEnvVar';
import { daoAwsSsoDeviceLogin } from '@src/access/daos/daoAwsSsoDeviceLogin';

import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { asAwsSsoTokenCachePath } from './asAwsSsoTokenCachePath';
import { getOneAwsSsoLoginSlot } from './getOneAwsSsoLoginSlot';
import { invokeAwsSsoDeviceLogin } from './invokeAwsSsoDeviceLogin';
import { setAwsSsoDeviceLoginRedeemed } from './setAwsSsoDeviceLoginRedeemed';

/**
 * .mock = asAwsSsoDeviceRedeemOutcome, made to throw while `castFault.on` is set
 * .why = no answer of aws makes the real cast throw; the clamp is that a throw between the ask and
 *        the settle still lets the claim go. the files and aws (the stub) are real
 * .real = asAwsSsoDeviceRedeemOutcome.test.ts proves the real cast of every answer
 */
const castFault = { on: false };
jest.mock('./asAwsSsoDeviceRedeemOutcome', () => {
  const actual = jest.requireActual('./asAwsSsoDeviceRedeemOutcome');
  return {
    ...actual,
    asAwsSsoDeviceRedeemOutcome: (input: { error: unknown }) => {
      if (castFault.on) throw new Error('a defect in the cast');
      return actual.asAwsSsoDeviceRedeemOutcome(input);
    },
  };
});

const PROFILE = 'acme.dev';
const SESSION = 'acme';
const START_URL = 'https://acme.awsapps.com/start';

describe('setAwsSsoDeviceLoginRedeemed', () => {
  const envBefore = {
    HOME: process.env['HOME'],
    XDG_RUNTIME_DIR: process.env['XDG_RUNTIME_DIR'],
    AWS_CONFIG_FILE: process.env['AWS_CONFIG_FILE'],
    AWS_ENDPOINT_URL_SSO_OIDC: process.env['AWS_ENDPOINT_URL_SSO_OIDC'],
  };
  const scene = useBeforeAll(async () => {
    const dir = genTempDir({ slug: 'device-redeem-settle' });
    const configFile = join(dir, 'aws.config');
    writeFileSync(
      configFile,
      [
        `[profile ${PROFILE}]`,
        `sso_session = ${SESSION}`,
        'sso_account_id = 123456789012',
        'sso_role_name = dev',
        '',
        `[sso-session ${SESSION}]`,
        `sso_start_url = ${START_URL}`,
        'sso_region = us-east-1',
        '',
      ].join('\n'),
    );
    const stub = await genAwsSsoOidcStub({});
    setProcessEnvVar({ name: 'HOME', value: dir });
    setProcessEnvVar({ name: 'XDG_RUNTIME_DIR', value: dir });
    setProcessEnvVar({ name: 'AWS_CONFIG_FILE', value: configFile });
    setProcessEnvVar({
      name: 'AWS_ENDPOINT_URL_SSO_OIDC',
      value: stub.endpoint,
    });
    const slot = getOneAwsSsoLoginSlot({ profileName: PROFILE, configFile });
    const tokenPath = asAwsSsoTokenCachePath({
      homeDir: dir,
      sessionName: SESSION,
      startUrl: START_URL,
    });
    return { stub, slot, tokenPath };
  });
  afterAll(async () => {
    Object.entries(envBefore).forEach(([name, value]) =>
      setProcessEnvVar({ name, value }),
    );
    await scene.stub.close();
  });

  given('[case1] a redeem whose judgement of the answer throws', () => {
    when('[t0] the cast of the answer fails mid-call', () => {
      const redeem = useBeforeAll(async () => {
        // a first run starts the login, whose record a re-run then claims to redeem
        const spyLog = jest.spyOn(console, 'log').mockImplementation(() => {});
        try {
          await invokeAwsSsoDeviceLogin({
            profileName: PROFILE,
            slot: scene.slot,
            isLiveReader: false,
            timeout: { seconds: 30 },
            indent: '',
          });
        } finally {
          spyLog.mockRestore();
        }
        const found = daoAwsSsoDeviceLogin.getOne(scene.slot);
        if (found.status !== 'found')
          throw new MalfunctionError('the first run left no record', {
            found: found.status,
            hint: 'the first run should detach with a record; check the stub',
          });
        const claim = daoAwsSsoDeviceLogin.findsertRedeemClaim({
          slot: scene.slot,
          stamp: found.stamp,
        });
        if (!claim)
          throw new MalfunctionError('the redeem claim was not taken', {
            hint: 'the record the slot shows should be claimable',
          });

        scene.stub.setTokenAnswers({ answers: ['unapproved'] });
        castFault.on = true;
        try {
          const error = await getError(
            setAwsSsoDeviceLoginRedeemed({
              profileName: PROFILE,
              slot: scene.slot,
              claim: claim.claim,
              record: claim.record,
              tokenPath: scene.tokenPath,
            }),
          );
          return { error, claim };
        } finally {
          castFault.on = false;
        }
      });

      then('the error surfaces whole', () => {
        expect(redeem.error.message).toEqual('a defect in the cast');
      });

      then(
        'the claim is let go: the code is back in the slot, and no redeem claim is left',
        () => {
          expect(daoAwsSsoDeviceLogin.getOne(scene.slot)).toMatchObject({
            status: 'found',
            record: { deviceCode: redeem.claim.record.deviceCode },
          });
          expect(
            existsSync(daoAwsSsoDeviceLogin.getOnePaths(scene.slot).redeem),
          ).toEqual(false);
        },
      );
    });
  });
});
