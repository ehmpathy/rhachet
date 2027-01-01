import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import { useRuntimeDirScene } from '@src/.test/infra/useRuntimeDirScene';
import {
  type AwsSsoDeviceLogin,
  daoAwsSsoDeviceLogin,
} from '@src/access/daos/daoAwsSsoDeviceLogin';
import { daoAwsSsoLoginInflight } from '@src/access/daos/daoAwsSsoLoginInflight';

import {
  existsSync,
  readdirSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { dirname } from 'node:path';

const target = { target: 'sso-session:acme', configFile: null };

const RECORD: AwsSsoDeviceLogin = {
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

const getAllNamesOfTheSlot = (): string[] => {
  const { record } = daoAwsSsoDeviceLogin.getOnePaths(target);
  const prefix = record.replace(/\.device\.json$/, '.device');
  const dir = dirname(record);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((name) => `${dir}/${name}`.startsWith(prefix));
};

describe('daoAwsSsoDeviceLogin', () => {
  given('[case1] the paths for a login target', () => {
    useRuntimeDirScene({ slug: 'dao-sso-device-c1', isolateAwsConfig: false });

    when('[t0] the paths are read', () => {
      then('they sit beside the poller record, in the same own dir', () => {
        const paths = daoAwsSsoDeviceLogin.getOnePaths(target);
        const poller = daoAwsSsoLoginInflight.getOnePaths(target);
        expect(dirname(paths.record)).toEqual(dirname(poller.record));
        expect(paths.record).toEqual(
          poller.record.replace(/\.json$/, '.device.json'),
        );
        expect(paths.redeem).toEqual(
          poller.record.replace(/\.json$/, '.device.redeem.json'),
        );
      });
    });
  });

  given('[case2] a cold slot', () => {
    useRuntimeDirScene({ slug: 'dao-sso-device-c2', isolateAwsConfig: false });

    when('[t0] the slot is read', () => {
      then('it reads as absent', () => {
        expect(daoAwsSsoDeviceLogin.getOne(target)).toEqual({
          status: 'absent',
        });
      });
    });

    when('[t1] two racers claim the slot', () => {
      then(
        'the first wins, the second loses, and the slot reads claimed',
        () => {
          const { record } = daoAwsSsoDeviceLogin.getOnePaths(target);
          expect(
            daoAwsSsoDeviceLogin.findsertClaim({ recordPath: record }),
          ).toEqual({ claimed: true });
          expect(
            daoAwsSsoDeviceLogin.findsertClaim({ recordPath: record }),
          ).toEqual({ claimed: false });
          expect(daoAwsSsoDeviceLogin.getOne(target).status).toEqual('claimed');
        },
      );
    });

    when('[t2] the record is written over the claim', () => {
      then('it reads back whole, at 0600, with no temp name left', () => {
        const { record } = daoAwsSsoDeviceLogin.getOnePaths(target);
        daoAwsSsoDeviceLogin.upsert({ recordPath: record, record: RECORD });
        expect(daoAwsSsoDeviceLogin.getOne(target)).toEqual({
          status: 'found',
          record: RECORD,
        });
        expect(statSync(record).mode & 0o777).toEqual(0o600);
        expect(getAllNamesOfTheSlot()).toEqual([record.split('/').pop()]);
      });
    });
  });

  given('[case3] a written record, and re-runs that race to redeem it', () => {
    useRuntimeDirScene({ slug: 'dao-sso-device-c3', isolateAwsConfig: false });

    when('[t0] two re-runs claim the redeem', () => {
      then('one takes the record; the other finds it gone', () => {
        const { record } = daoAwsSsoDeviceLogin.getOnePaths(target);
        daoAwsSsoDeviceLogin.findsertClaim({ recordPath: record });
        daoAwsSsoDeviceLogin.upsert({ recordPath: record, record: RECORD });
        const first = daoAwsSsoDeviceLogin.findsertRedeemClaim(target);
        const second = daoAwsSsoDeviceLogin.findsertRedeemClaim(target);
        expect(first).toEqual({ record: RECORD });
        expect(second).toEqual(null);
      });

      then('a peer reads the slot as a redeem in flight, not absent', () => {
        expect(daoAwsSsoDeviceLogin.getOne(target).status).toEqual(
          'redeem-claimed',
        );
      });
    });

    when('[t1] the redeem learns the code is not yet approved', () => {
      then('the record returns to the slot, with the time of the ask', () => {
        const askedAt = asIsoTimeStamp('2027-01-01T10:03:00.000Z');
        const result = daoAwsSsoDeviceLogin.setRedeemReturned({
          ...target,
          record: { ...RECORD, askedAt },
        });
        expect(result).toEqual({ returned: true });
        expect(daoAwsSsoDeviceLogin.getOne(target)).toEqual({
          status: 'found',
          record: { ...RECORD, askedAt },
        });
        const { record } = daoAwsSsoDeviceLogin.getOnePaths(target);
        expect(getAllNamesOfTheSlot()).toEqual([record.split('/').pop()]);
      });
    });

    when('[t2] a peer claimed the slot while the redeem was out', () => {
      then('the return leaves the peer record, and drops its own copy', () => {
        expect(daoAwsSsoDeviceLogin.findsertRedeemClaim(target)).not.toEqual(
          null,
        );
        const { record } = daoAwsSsoDeviceLogin.getOnePaths(target);
        const peer = { ...RECORD, userCode: 'WXYZ-PEER' };
        daoAwsSsoDeviceLogin.upsert({ recordPath: record, record: peer });
        const result = daoAwsSsoDeviceLogin.setRedeemReturned({
          ...target,
          record: RECORD,
        });
        expect(result).toEqual({ returned: false });
        expect(daoAwsSsoDeviceLogin.getOne(target)).toEqual({
          status: 'found',
          record: peer,
        });
        expect(getAllNamesOfTheSlot()).toEqual([record.split('/').pop()]);
      });
    });

    when('[t3] a redeem ends the login', () => {
      then(
        'the redeem claim is removed, and no file of the slot is left',
        () => {
          daoAwsSsoDeviceLogin.findsertRedeemClaim(target);
          daoAwsSsoDeviceLogin.delRedeemClaim(target);
          expect(getAllNamesOfTheSlot()).toEqual([]);
          expect(daoAwsSsoDeviceLogin.getOne(target)).toEqual({
            status: 'absent',
          });
        },
      );
    });
  });

  given(
    '[case6] a record written minutes ago, claimed for a redeem now',
    () => {
      useRuntimeDirScene({
        slug: 'dao-sso-device-c6',
        isolateAwsConfig: false,
      });

      when('[t0] a peer reads the redeem claim', () => {
        then(
          'it reads as a fresh claim, never as one as old as the record',
          () => {
            const { record } = daoAwsSsoDeviceLogin.getOnePaths(target);
            daoAwsSsoDeviceLogin.upsert({ recordPath: record, record: RECORD });
            const fiveMinutesAgo = new Date(Date.now() - 5 * 60_000);
            utimesSync(record, fiveMinutesAgo, fiveMinutesAgo);
            expect(
              daoAwsSsoDeviceLogin.findsertRedeemClaim(target),
            ).not.toEqual(null);
            const found = daoAwsSsoDeviceLogin.getOne(target);
            expect(found.status).toEqual('redeem-claimed');
            const claimedAtMs =
              found.status === 'redeem-claimed' ? found.claimedAtMs : null;
            expect(Date.now() - (claimedAtMs ?? 0)).toBeLessThan(10_000);
          },
        );
      });
    },
  );

  given('[case4] a file at the record path that keyrack never wrote', () => {
    useRuntimeDirScene({ slug: 'dao-sso-device-c4', isolateAwsConfig: false });

    when('[t0] the slot is read, then a redeem is claimed', () => {
      then('it reads claimed, and a redeem drops it, never redeems it', () => {
        daoAwsSsoLoginInflight.findsertDir();
        const { record } = daoAwsSsoDeviceLogin.getOnePaths(target);
        writeFileSync(record, '{"deviceCode":42}');
        expect(daoAwsSsoDeviceLogin.getOne(target).status).toEqual('claimed');
        expect(daoAwsSsoDeviceLogin.findsertRedeemClaim(target)).toEqual(null);
        expect(getAllNamesOfTheSlot()).toEqual([]);
      });
    });
  });

  given('[case5] a login to remove', () => {
    useRuntimeDirScene({ slug: 'dao-sso-device-c5', isolateAwsConfig: false });

    when('[t0] the record and a stale redeem claim are both there', () => {
      then('del removes both, and a second del is a no-op', () => {
        const paths = daoAwsSsoDeviceLogin.getOnePaths(target);
        daoAwsSsoDeviceLogin.upsert({
          recordPath: paths.record,
          record: RECORD,
        });
        daoAwsSsoDeviceLogin.upsert({
          recordPath: paths.redeem,
          record: RECORD,
        });
        daoAwsSsoDeviceLogin.del(target);
        expect(getAllNamesOfTheSlot()).toEqual([]);
        daoAwsSsoDeviceLogin.del(target);
        expect(getAllNamesOfTheSlot()).toEqual([]);
      });
    });
  });
});
