import { asIsoTimeStamp, type IsoTimeStamp, now, subDuration } from 'iso-time';
import { given, then, when } from 'test-fns';

import { useRuntimeDirScene } from '@src/.test/infra/useRuntimeDirScene';
import {
  type AwsSsoDeviceLogin,
  daoAwsSsoDeviceLogin,
} from '@src/access/daos/daoAwsSsoDeviceLogin';
import { daoAwsSsoLoginInflight } from '@src/access/daos/daoAwsSsoLoginInflight';

import { spawnSync } from 'node:child_process';
import { delAwsSsoLoginInflightIfEnded } from './delAwsSsoLoginInflightIfEnded';
import { getOneAwsSsoLoginSlot } from './invokeAwsSsoLogin/getOneAwsSsoLoginSlot';

// .note = the slot is resolved at call time, as prod resolves it, so it follows the scene's config
const profile = { profileName: 'acme.prod', configFile: null };

const DEVICE_RECORD: AwsSsoDeviceLogin = {
  startedAt: asIsoTimeStamp('2027-01-01T10:00:00.000Z'),
  expiresAt: asIsoTimeStamp('2027-01-01T10:10:00.000Z'),
  intervalSeconds: 5,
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
};

/**
 * .what = write a record for the slot, with the given pid
 */
const setRecord = (input: { pid: number; startedAt?: IsoTimeStamp }) => {
  const paths = daoAwsSsoLoginInflight.getOnePaths(
    getOneAwsSsoLoginSlot(profile),
  );
  daoAwsSsoLoginInflight.findsertClaim({ recordPath: paths.record });
  daoAwsSsoLoginInflight.upsert({
    recordPath: paths.record,
    record: { pid: input.pid, startedAt: input.startedAt ?? now() },
  });
};

/**
 * .what = read the slot's record
 */
const getRecord = () =>
  daoAwsSsoLoginInflight.getOne({
    recordPath: daoAwsSsoLoginInflight.getOnePaths(
      getOneAwsSsoLoginSlot(profile),
    ).record,
  });

describe('delAwsSsoLoginInflightIfEnded', () => {
  given('[case1] no record', () => {
    useRuntimeDirScene({ slug: 'del-inflight-c1', isolateAwsConfig: true });

    when('[t0] the drop runs', () => {
      then('it is a no-op', () => {
        expect(() => delAwsSsoLoginInflightIfEnded(profile)).not.toThrow();
        expect(getRecord()).toEqual(null);
      });
    });
  });

  given('[case2] a record whose poller still runs', () => {
    useRuntimeDirScene({ slug: 'del-inflight-c2', isolateAwsConfig: true });

    when('[t0] the drop runs', () => {
      then('the record is kept, since the live poller owns it', () => {
        setRecord({ pid: process.pid });
        delAwsSsoLoginInflightIfEnded(profile);
        expect(getRecord()).toMatchObject({ pid: process.pid });
      });
    });
  });

  given('[case3] a record whose poller has ended', () => {
    useRuntimeDirScene({ slug: 'del-inflight-c3', isolateAwsConfig: true });

    when('[t0] the drop runs', () => {
      then('the record is dropped', () => {
        // a pid that ran and was reaped: spawnSync waits for its exit
        const ended = spawnSync('true');
        setRecord({ pid: ended.pid });
        delAwsSsoLoginInflightIfEnded(profile);
        expect(getRecord()).toEqual(null);
      });
    });
  });

  given('[case4] a bare claim, mid-spawn', () => {
    useRuntimeDirScene({ slug: 'del-inflight-c4', isolateAwsConfig: true });

    when('[t0] the drop runs', () => {
      then(
        'the claim is kept, since its claimer is about to write its pid',
        () => {
          daoAwsSsoLoginInflight.findsertClaim({
            recordPath: daoAwsSsoLoginInflight.getOnePaths(
              getOneAwsSsoLoginSlot(profile),
            ).record,
          });
          delAwsSsoLoginInflightIfEnded(profile);
          expect(getRecord()).toEqual('claimed');
        },
      );
    });
  });

  given(
    '[case5] a record past the stale window, whose pid still answers',
    () => {
      useRuntimeDirScene({ slug: 'del-inflight-c5', isolateAwsConfig: true });

      when('[t0] the drop runs', () => {
        then(
          'the record is dropped, since its pid may be a recycled one',
          () => {
            // a live pid (this test's own), under a record written twenty minutes ago
            setRecord({
              pid: process.pid,
              startedAt: subDuration(now(), { minutes: 20 }),
            });
            delAwsSsoLoginInflightIfEnded(profile);
            expect(getRecord()).toEqual(null);
          },
        );
      });
    },
  );

  given(
    '[case6] a device record left by a login the session no longer needs',
    () => {
      useRuntimeDirScene({ slug: 'del-inflight-c6', isolateAwsConfig: true });

      when('[t0] the drop runs', () => {
        then('the device record is dropped, with the secret in it', () => {
          const slot = getOneAwsSsoLoginSlot(profile);
          daoAwsSsoDeviceLogin.upsert({
            recordPath: daoAwsSsoDeviceLogin.getOnePaths(slot).record,
            record: DEVICE_RECORD,
          });
          delAwsSsoLoginInflightIfEnded(profile);
          expect(daoAwsSsoDeviceLogin.getOne(slot).status).toEqual('absent');
        });
      });

      when('[t1] a redeem of it is in flight', () => {
        then('the redeem claim is left to its owner', () => {
          const slot = getOneAwsSsoLoginSlot(profile);
          daoAwsSsoDeviceLogin.upsert({
            recordPath: daoAwsSsoDeviceLogin.getOnePaths(slot).record,
            record: DEVICE_RECORD,
          });
          daoAwsSsoDeviceLogin.findsertRedeemClaim(slot);
          delAwsSsoLoginInflightIfEnded(profile);
          expect(daoAwsSsoDeviceLogin.getOne(slot).status).toEqual(
            'redeem-claimed',
          );
          daoAwsSsoDeviceLogin.del(slot);
        });
      });
    },
  );
});
