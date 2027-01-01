import { MalfunctionError } from 'helpful-errors';
import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import { genSampleAwsSsoDeviceLogin } from '@src/.test/assets/genSampleAwsSsoDeviceLogin';
import { delAwsSsoDeviceSlotFiles } from '@src/.test/infra/delAwsSsoDeviceSlotFiles';
import { setAwsSsoDeviceSlotFile } from '@src/.test/infra/setAwsSsoDeviceSlotFile';
import { useRuntimeDirScene } from '@src/.test/infra/useRuntimeDirScene';
import {
  type AwsSsoDeviceLoginStamp,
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
import { basename, dirname, join } from 'node:path';

const target = { target: 'sso-session:acme', configFile: null };

const RECORD = genSampleAwsSsoDeviceLogin();

// .note = a temp name of `setFileAtomic` leads with a dot (`.<name>.<pid>.<hex>.tmp`), so the
//         dot is dropped before the match, or a temp left behind would go unseen
const getAllNamesOfTheSlot = (): string[] => {
  const { record } = daoAwsSsoDeviceLogin.getOnePaths(target);
  const stem = basename(record).replace(/\.device\.json$/, '.device');
  const dir = dirname(record);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.replace(/^\./, '').startsWith(stem))
    .sort();
};

/** the stamp of the file the slot shows now, as a peer's judgement reads it */
const getStampOfSlot = (): AwsSsoDeviceLoginStamp => {
  const found = daoAwsSsoDeviceLogin.getOne(target);
  if (found.status === 'absent')
    throw new MalfunctionError('expected a file in the slot', {
      slot: target,
      hint: 'the case should put a record or a claim in the slot first; check its setup',
    });
  return found.stamp;
};

/** the moment a redeem claim was taken, as a peer's judgement reads it */
const getRedeemClaimedAt = (): string => {
  const found = daoAwsSsoDeviceLogin.getOne(target);
  if (found.status !== 'redeem-claimed')
    throw new MalfunctionError('expected a redeem claim', {
      slot: target,
      found: found.status,
      hint: 'the case should claim the redeem before it reads its time; check its setup',
    });
  return found.claimedAt;
};

/** claim the slot and write a record over the claim, as a starter does */
const setStartedRecord = (record = RECORD): AwsSsoDeviceLoginStamp => {
  const claimed = daoAwsSsoDeviceLogin.findsertClaim(target);
  if (!claimed.claimed)
    throw new MalfunctionError('expected a free slot', {
      slot: target,
      hint: 'the case should start with no claim in the slot; check its setup',
    });
  const { written } = daoAwsSsoDeviceLogin.setRecord({
    slot: target,
    claim: claimed.claim,
    record,
  });
  if (!written)
    throw new MalfunctionError('expected the record written', {
      slot: target,
      hint: 'a peer may have reaped the claim; the case should own the slot alone',
    });
  return getStampOfSlot();
};

/** the names a test expects the slot to show */
const asNames = (...paths: string[]): string[] =>
  Array.from(paths, (path) => basename(path)).sort();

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

    when('[t1] the dao surface is read', () => {
      then(
        'no writer takes a path, no op wipes a slot whole, and each removal names a stamp',
        () => {
          expect(Object.keys(daoAwsSsoDeviceLogin).sort()).toEqual(
            [
              'delClaim',
              'delCopiesIfStale',
              'delRecord',
              'delRedeemClaim',
              'findsertClaim',
              'findsertRedeemClaim',
              'getOne',
              'getOnePaths',
              'setRecord',
              'setRedeemReturned',
            ].sort(),
          );
        },
      );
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
        '[i001] the first wins, the second loses, and the slot shows the winner claim',
        () => {
          const first = daoAwsSsoDeviceLogin.findsertClaim(target);
          expect(first.claimed).toEqual(true);
          expect(daoAwsSsoDeviceLogin.findsertClaim(target)).toEqual({
            claimed: false,
          });
          expect(daoAwsSsoDeviceLogin.getOne(target)).toMatchObject({
            status: 'claimed',
            stamp: first.claimed ? first.claim : null,
          });
          delAwsSsoDeviceSlotFiles({ slot: target });
        },
      );
    });

    when('[t2] the record is written over the claim', () => {
      then('it reads back whole, at 0600, with no other name left', () => {
        const { record } = daoAwsSsoDeviceLogin.getOnePaths(target);
        setStartedRecord();
        expect(daoAwsSsoDeviceLogin.getOne(target)).toMatchObject({
          status: 'found',
          record: RECORD,
        });
        expect(statSync(record).mode & 0o777).toEqual(0o600);
        expect(getAllNamesOfTheSlot()).toEqual(asNames(record));
        delAwsSsoDeviceSlotFiles({ slot: target });
      });
    });

    when(
      '[t3] a peer reaped the starter claim as stale and claimed anew, while aws answered',
      () => {
        then(
          '[i001] the starter writes naught, and the peer claim stands',
          () => {
            const { record } = daoAwsSsoDeviceLogin.getOnePaths(target);
            const starter = daoAwsSsoDeviceLogin.findsertClaim(target);
            if (!starter.claimed)
              throw new MalfunctionError('expected a free slot', {
                slot: target,
                hint: 'the case should start with no claim in the slot; check its setup',
              });
            daoAwsSsoDeviceLogin.delClaim({
              slot: target,
              stamp: starter.claim,
            });
            const peer = daoAwsSsoDeviceLogin.findsertClaim(target);
            if (!peer.claimed)
              throw new MalfunctionError('expected a free slot', {
                slot: target,
                hint: 'the case should start with no claim in the slot; check its setup',
              });

            expect(
              daoAwsSsoDeviceLogin.setRecord({
                slot: target,
                claim: starter.claim,
                record: RECORD,
              }),
            ).toEqual({ written: false });
            expect(daoAwsSsoDeviceLogin.getOne(target)).toMatchObject({
              status: 'claimed',
              stamp: peer.claim,
            });
            expect(getAllNamesOfTheSlot()).toEqual(asNames(record));
            delAwsSsoDeviceSlotFiles({ slot: target });
          },
        );
      },
    );
  });

  given('[case3] a written record, and re-runs that race to redeem it', () => {
    useRuntimeDirScene({ slug: 'dao-sso-device-c3', isolateAwsConfig: false });

    when('[t0] two re-runs claim the redeem of the record they judged', () => {
      then('[i002] one takes the record; the other finds it gone', () => {
        const stamp = setStartedRecord();
        const first = daoAwsSsoDeviceLogin.findsertRedeemClaim({
          slot: target,
          stamp,
        });
        const second = daoAwsSsoDeviceLogin.findsertRedeemClaim({
          slot: target,
          stamp,
        });
        expect(first?.record).toEqual(RECORD);
        expect(second).toEqual(null);
      });

      then('a peer reads the slot as a redeem in flight, not absent', () => {
        expect(daoAwsSsoDeviceLogin.getOne(target).status).toEqual(
          'redeem-claimed',
        );
      });
    });

    when('[t1] the redeem learns the code is not yet approved', () => {
      then(
        'the record returns to the slot, with the time of the ask, and the stamp it shows',
        () => {
          const askedAt = asIsoTimeStamp('2027-01-01T10:03:00.000Z');
          const result = daoAwsSsoDeviceLogin.setRedeemReturned({
            slot: target,
            claim: getStampOfSlot(),
            record: { ...RECORD, askedAt },
          });
          expect(result.returned).toEqual(true);
          expect(daoAwsSsoDeviceLogin.getOne(target)).toEqual({
            status: 'found',
            record: { ...RECORD, askedAt },
            stamp: result.returned ? result.stamp : null,
          });
          const { record } = daoAwsSsoDeviceLogin.getOnePaths(target);
          expect(getAllNamesOfTheSlot()).toEqual(asNames(record));
        },
      );
    });

    when('[t2] a peer claimed the slot while the redeem was out', () => {
      then('the return leaves the peer record, and drops its own copy', () => {
        const claimed = daoAwsSsoDeviceLogin.findsertRedeemClaim({
          slot: target,
          stamp: getStampOfSlot(),
        });
        if (!claimed)
          throw new MalfunctionError('expected the redeem claimed', {
            slot: target,
            hint: 'the case should leave a record in the slot to claim; check its setup',
          });
        const peer = { ...RECORD, userCode: 'WXYZ-PEER' };
        const { path } = setAwsSsoDeviceSlotFile({
          slot: target,
          at: 'record',
          record: peer,
        });
        const result = daoAwsSsoDeviceLogin.setRedeemReturned({
          slot: target,
          claim: claimed.claim,
          record: RECORD,
        });
        expect(result).toEqual({ returned: false });
        expect(daoAwsSsoDeviceLogin.getOne(target)).toMatchObject({
          status: 'found',
          record: peer,
        });
        expect(getAllNamesOfTheSlot()).toEqual(asNames(path));
      });
    });

    when('[t3] a redeem ends the login', () => {
      then(
        '[i003] the redeem claim is removed, and no file of the slot is left',
        () => {
          const claimed = daoAwsSsoDeviceLogin.findsertRedeemClaim({
            slot: target,
            stamp: getStampOfSlot(),
          });
          if (!claimed)
            throw new MalfunctionError('expected the redeem claimed', {
              slot: target,
              hint: 'the case should leave a record in the slot to claim; check its setup',
            });
          expect(
            daoAwsSsoDeviceLogin.delRedeemClaim({
              slot: target,
              stamp: claimed.claim,
            }),
          ).toEqual({ deleted: true });
          expect(getAllNamesOfTheSlot()).toEqual([]);
          expect(daoAwsSsoDeviceLogin.getOne(target)).toEqual({
            status: 'absent',
          });
        },
      );
    });

    when(
      '[t4] a peer handed back the record with a fresh ask, after the judgement',
      () => {
        then(
          '[i002] the redeem claims naught, and the handed-back record stands whole',
          () => {
            const judged = setStartedRecord();
            const handed = {
              ...RECORD,
              askedAt: asIsoTimeStamp('2027-01-01T10:04:00.000Z'),
            };
            const { path } = setAwsSsoDeviceSlotFile({
              slot: target,
              at: 'record',
              record: handed,
            });
            expect(
              daoAwsSsoDeviceLogin.findsertRedeemClaim({
                slot: target,
                stamp: judged,
              }),
            ).toEqual(null);
            expect(daoAwsSsoDeviceLogin.getOne(target)).toMatchObject({
              status: 'found',
              record: handed,
            });
            expect(getAllNamesOfTheSlot()).toEqual(asNames(path));
            delAwsSsoDeviceSlotFiles({ slot: target });
          },
        );
      },
    );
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
            setStartedRecord();
            const fiveMinutesAgo = new Date(Date.now() - 5 * 60_000);
            utimesSync(record, fiveMinutesAgo, fiveMinutesAgo);
            expect(
              daoAwsSsoDeviceLogin.findsertRedeemClaim({
                slot: target,
                stamp: getStampOfSlot(),
              }),
            ).not.toEqual(null);
            expect(Date.now() - Date.parse(getRedeemClaimedAt())).toBeLessThan(
              10_000,
            );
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
        expect(
          daoAwsSsoDeviceLogin.findsertRedeemClaim({
            slot: target,
            stamp: getStampOfSlot(),
          }),
        ).toEqual(null);
        expect(getAllNamesOfTheSlot()).toEqual([]);
      });
    });
  });

  given('[case5] a redeem claim a peer judged stale', () => {
    useRuntimeDirScene({ slug: 'dao-sso-device-c5', isolateAwsConfig: false });

    when('[t0] the claim at the path is the very one judged', () => {
      then('it goes, and no file of the slot is left', () => {
        setAwsSsoDeviceSlotFile({ slot: target, at: 'redeem', record: RECORD });
        expect(
          daoAwsSsoDeviceLogin.delRedeemClaim({
            slot: target,
            stamp: getStampOfSlot(),
          }),
        ).toEqual({ deleted: true });
        expect(getAllNamesOfTheSlot()).toEqual([]);
      });
    });

    when(
      '[t1] the owner handed it back and a fresh re-run claimed anew, after the judgement',
      () => {
        then(
          '[i004] the fresh claim stands whole; only the judged one may go',
          () => {
            setAwsSsoDeviceSlotFile({
              slot: target,
              at: 'redeem',
              record: RECORD,
            });
            const judged = getStampOfSlot();
            const fresh = { ...RECORD, userCode: 'WXYZ-FRESH' };
            const { path } = setAwsSsoDeviceSlotFile({
              slot: target,
              at: 'redeem',
              record: fresh,
            });

            expect(
              daoAwsSsoDeviceLogin.delRedeemClaim({
                slot: target,
                stamp: judged,
              }),
            ).toEqual({ deleted: false });
            expect(getAllNamesOfTheSlot()).toEqual(asNames(path));
            delAwsSsoDeviceSlotFiles({ slot: target });
          },
        );
      },
    );

    when('[t2] the slot is empty', () => {
      then('the reap is a no-op', () => {
        expect(
          daoAwsSsoDeviceLogin.delRedeemClaim({
            slot: target,
            stamp: { ino: 1, mtimeMs: 1, hash: 'none' },
          }),
        ).toEqual({ deleted: false });
        expect(getAllNamesOfTheSlot()).toEqual([]);
      });
    });
  });

  given('[case7] a dead record to drop, beside files a peer owns', () => {
    useRuntimeDirScene({ slug: 'dao-sso-device-c7', isolateAwsConfig: false });

    when('[t0] a peer has a redeem claim beside the record', () => {
      then('only the record goes; the peer claim stays whole', () => {
        const peer = { ...RECORD, userCode: 'WXYZ-PEER' };
        const redeem = setAwsSsoDeviceSlotFile({
          slot: target,
          at: 'redeem',
          record: peer,
        });
        const stamp = setStartedRecord();
        expect(daoAwsSsoDeviceLogin.delRecord({ slot: target, stamp })).toEqual(
          { deleted: true },
        );
        expect(daoAwsSsoDeviceLogin.getOne(target).status).toEqual(
          'redeem-claimed',
        );
        expect(getAllNamesOfTheSlot()).toEqual(asNames(redeem.path));
        delAwsSsoDeviceSlotFiles({ slot: target });
      });
    });

    when(
      '[t1] a peer dropped the same dead record and wrote a fresh one, after the judgement',
      () => {
        then('[i001] the fresh record stands whole', () => {
          const judged = setStartedRecord();
          const fresh = { ...RECORD, userCode: 'WXYZ-FRESH' };
          const { path } = setAwsSsoDeviceSlotFile({
            slot: target,
            at: 'record',
            record: fresh,
          });
          expect(
            daoAwsSsoDeviceLogin.delRecord({ slot: target, stamp: judged }),
          ).toEqual({ deleted: false });
          expect(daoAwsSsoDeviceLogin.getOne(target)).toMatchObject({
            status: 'found',
            record: fresh,
          });
          expect(getAllNamesOfTheSlot()).toEqual(asNames(path));
          delAwsSsoDeviceSlotFiles({ slot: target });
        });
      },
    );

    when(
      '[t2] a peer redeemed the record and handed it back, after the judgement',
      () => {
        then('[i001] the handed-back record stands whole', () => {
          const judged = setStartedRecord();
          const claimed = daoAwsSsoDeviceLogin.findsertRedeemClaim({
            slot: target,
            stamp: judged,
          });
          if (!claimed)
            throw new MalfunctionError('expected the redeem claimed', {
              slot: target,
              hint: 'the case should leave a record in the slot to claim; check its setup',
            });
          const handed = {
            ...RECORD,
            askedAt: asIsoTimeStamp('2027-01-01T10:04:00.000Z'),
          };
          daoAwsSsoDeviceLogin.setRedeemReturned({
            slot: target,
            claim: claimed.claim,
            record: handed,
          });
          expect(
            daoAwsSsoDeviceLogin.delRecord({ slot: target, stamp: judged }),
          ).toEqual({ deleted: false });
          expect(daoAwsSsoDeviceLogin.getOne(target)).toMatchObject({
            status: 'found',
            record: handed,
          });
          delAwsSsoDeviceSlotFiles({ slot: target });
        });
      },
    );

    when('[t3] the slot is empty', () => {
      then('the drop is a no-op', () => {
        expect(
          daoAwsSsoDeviceLogin.delRecord({
            slot: target,
            stamp: { ino: 1, mtimeMs: 1, hash: 'none' },
          }),
        ).toEqual({ deleted: false });
        expect(getAllNamesOfTheSlot()).toEqual([]);
      });
    });
  });

  given('[case8] a stale bare claim to drop, beside files a peer owns', () => {
    useRuntimeDirScene({ slug: 'dao-sso-device-c8', isolateAwsConfig: false });

    when('[t0] the slot has only the judged claim', () => {
      then('the claim goes', () => {
        daoAwsSsoDeviceLogin.findsertClaim(target);
        expect(
          daoAwsSsoDeviceLogin.delClaim({
            slot: target,
            stamp: getStampOfSlot(),
          }),
        ).toEqual({ deleted: true });
        expect(getAllNamesOfTheSlot()).toEqual([]);
      });
    });

    when(
      '[t1] a peer reaped the same stale claim and claimed anew, after the judgement',
      () => {
        then(
          '[i004] the fresh claim stands, so two starters never mint two codes',
          () => {
            const { record } = daoAwsSsoDeviceLogin.getOnePaths(target);
            daoAwsSsoDeviceLogin.findsertClaim(target);
            const judged = getStampOfSlot();
            daoAwsSsoDeviceLogin.delClaim({ slot: target, stamp: judged });
            const fresh = daoAwsSsoDeviceLogin.findsertClaim(target);
            if (!fresh.claimed)
              throw new MalfunctionError('expected a free slot', {
                slot: target,
                hint: 'the case should start with no claim in the slot; check its setup',
              });

            expect(
              daoAwsSsoDeviceLogin.delClaim({ slot: target, stamp: judged }),
            ).toEqual({ deleted: false });
            expect(daoAwsSsoDeviceLogin.getOne(target)).toMatchObject({
              status: 'claimed',
              stamp: fresh.claim,
            });
            expect(getAllNamesOfTheSlot()).toEqual(asNames(record));
            delAwsSsoDeviceSlotFiles({ slot: target });
          },
        );
      },
    );

    when(
      '[t2] the starter wrote its record, and a peer has a redeem claim',
      () => {
        then('the record and the peer claim both stay whole', () => {
          const paths = daoAwsSsoDeviceLogin.getOnePaths(target);
          const peer = { ...RECORD, userCode: 'WXYZ-PEER' };
          setAwsSsoDeviceSlotFile({ slot: target, at: 'redeem', record: peer });
          const claimed = daoAwsSsoDeviceLogin.findsertClaim(target);
          if (!claimed.claimed)
            throw new MalfunctionError('expected a free slot', {
              slot: target,
              hint: 'the case should start with no claim in the slot; check its setup',
            });
          daoAwsSsoDeviceLogin.setRecord({
            slot: target,
            claim: claimed.claim,
            record: RECORD,
          });
          expect(
            daoAwsSsoDeviceLogin.delClaim({
              slot: target,
              stamp: claimed.claim,
            }),
          ).toEqual({ deleted: false });
          expect(daoAwsSsoDeviceLogin.getOne(target)).toMatchObject({
            status: 'found',
            record: RECORD,
          });
          expect(getAllNamesOfTheSlot()).toEqual(
            asNames(paths.record, paths.redeem),
          );
          delAwsSsoDeviceSlotFiles({ slot: target });
        });
      },
    );

    when('[t3] the slot is empty', () => {
      then('the drop is a no-op', () => {
        expect(
          daoAwsSsoDeviceLogin.delClaim({
            slot: target,
            stamp: { ino: 1, mtimeMs: 1, hash: 'none' },
          }),
        ).toEqual({ deleted: false });
        expect(getAllNamesOfTheSlot()).toEqual([]);
      });
    });
  });

  given('[case9] copies of the slot a killed run left', () => {
    useRuntimeDirScene({ slug: 'dao-sso-device-c9', isolateAwsConfig: false });

    /** plant a copy, with the secret in it, at each name a killed run may leave */
    const setCopiesOfAKilledRun = (): string[] => {
      daoAwsSsoLoginInflight.findsertDir();
      const paths = daoAwsSsoDeviceLogin.getOnePaths(target);
      const dir = dirname(paths.record);
      const stem = basename(paths.record).replace(/\.json$/, '');
      const names = [
        `${stem}.spent.4242.json`,
        `${stem}.started.4242.json`,
        `${stem}.redeem.spent.4242.json`,
        `${stem}.redeem.returned.4242.json`,
      ];
      names.forEach((name) =>
        writeFileSync(join(dir, name), JSON.stringify(RECORD), {
          mode: 0o600,
        }),
      );
      return names;
    };

    when('[t0] the copies are older than the bound', () => {
      then(
        '[i003] each copy goes, and the record and the redeem claim stay whole',
        () => {
          const paths = daoAwsSsoDeviceLogin.getOnePaths(target);
          const stamp = setStartedRecord();
          setAwsSsoDeviceSlotFile({
            slot: target,
            at: 'redeem',
            record: RECORD,
          });
          setCopiesOfAKilledRun();

          // the bound a moment ahead: every copy planted now is older than it
          const before = asIsoTimeStamp(new Date(Date.now() + 1_000));
          expect(
            daoAwsSsoDeviceLogin.delCopiesIfStale({ slot: target, before }),
          ).toEqual({ deleted: 4 });
          expect(getAllNamesOfTheSlot()).toEqual(
            asNames(paths.record, paths.redeem),
          );
          expect(getStampOfSlot()).toEqual(stamp);
          delAwsSsoDeviceSlotFiles({ slot: target });
        },
      );
    });

    when('[t1] the copies are younger than the bound', () => {
      then('each stays, since a live run may still own it', () => {
        const names = setCopiesOfAKilledRun();
        const before = asIsoTimeStamp(new Date(Date.now() - 60_000));
        expect(
          daoAwsSsoDeviceLogin.delCopiesIfStale({ slot: target, before }),
        ).toEqual({ deleted: 0 });
        expect(getAllNamesOfTheSlot()).toEqual([...names].sort());
        daoAwsSsoDeviceLogin.delCopiesIfStale({
          slot: target,
          before: asIsoTimeStamp(new Date(Date.now() + 1_000)),
        });
      });
    });

    when('[t2] the slot of another session has a copy', () => {
      then('the sweep of this slot leaves it be', () => {
        const other = { target: 'sso-session:other', configFile: null };
        daoAwsSsoLoginInflight.findsertDir();
        const otherRecord = daoAwsSsoDeviceLogin.getOnePaths(other).record;
        const otherCopy = otherRecord.replace(/\.json$/, '.spent.4242.json');
        writeFileSync(otherCopy, JSON.stringify(RECORD), { mode: 0o600 });
        daoAwsSsoDeviceLogin.delCopiesIfStale({
          slot: target,
          before: asIsoTimeStamp(new Date(Date.now() + 1_000)),
        });
        expect(existsSync(otherCopy)).toEqual(true);
      });
    });
  });
});
