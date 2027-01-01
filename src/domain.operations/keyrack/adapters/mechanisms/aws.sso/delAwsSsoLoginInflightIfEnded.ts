import { now } from 'iso-time';

import { daoAwsSsoDeviceLogin } from '@src/access/daos/daoAwsSsoDeviceLogin';
import { daoAwsSsoLoginInflight } from '@src/access/daos/daoAwsSsoLoginInflight';

import { AWS_SSO_LOGIN_RECORD_STALE_MS } from './invokeAwsSsoLogin/awsSsoLoginBounds';
import { getOneAwsSsoLoginSlot } from './invokeAwsSsoLogin/getOneAwsSsoLoginSlot';
import { isAwsSsoLoginRecordStale } from './invokeAwsSsoLogin/isAwsSsoLoginRecordStale';
import { isPidAlive } from './invokeAwsSsoLogin/isPidAlive';

/**
 * .what = drop the in-flight record for a profile's sso login, once its poller has ended
 * .why = a valid session means a detached login did its job, so its record is spent; but a
 *        poller that still runs (mid-write of the token, or a peer's fresh login) owns its
 *        record, and a delete under it would let the next caller mint a second code
 *
 * .note = idempotent: no record, or a fresh record whose poller lives, is a no-op
 */
export const delAwsSsoLoginInflightIfEnded = (input: {
  profileName: string;
  configFile: string | null;
}): void => {
  const slot = getOneAwsSsoLoginSlot(input);

  // trust no record until the dir it lives in is proven this user's own
  daoAwsSsoLoginInflight.findsertDir();

  // a device record is spent once the session is valid, and it has a secret in it: drop it
  // .note = a claim in flight (a start or a redeem) is left to its owner, who removes it itself;
  //         only the record read here goes, by its stamp, so a fresh one a peer writes since stays
  const device = daoAwsSsoDeviceLogin.getOne(slot);
  if (device.status === 'found')
    daoAwsSsoDeviceLogin.delRecord({ slot, stamp: device.stamp });

  const found = daoAwsSsoLoginInflight.getOne({
    recordPath: daoAwsSsoLoginInflight.getOnePaths(slot).record,
  });

  // no record, a bare claim (its claimer is mid-spawn), or a live poller: not ours to drop
  if (found === null || found === 'claimed') return;

  // a record past the stale window is spent whatever its pid says: that pid may be recycled
  const isStale = isAwsSsoLoginRecordStale({
    startedAt: found.startedAt,
    until: now(),
    staleMs: AWS_SSO_LOGIN_RECORD_STALE_MS,
  });
  if (!isStale && isPidAlive({ pid: found.pid })) return;

  // the poller ended, or its record outlived any poller of ours: the record is spent
  daoAwsSsoLoginInflight.del({ ...slot, expect: found });
};
