import type { IsoTimeStamp } from 'iso-time';

import { daoAwsSsoLoginInflight } from '@src/access/daos/daoAwsSsoLoginInflight';
import { delFileSync } from '@src/infra/filesystem/delFileSync';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { getFileStatOrNull } from '@src/infra/filesystem/getFileStatOrNull';
import { isErrnoEexist } from '@src/infra/filesystem/isErrnoEexist';
import { isErrnoEnoent } from '@src/infra/filesystem/isErrnoEnoent';

import { randomBytes } from 'node:crypto';
import {
  closeSync,
  linkSync,
  openSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { isAwsSsoDeviceLogin } from './isAwsSsoDeviceLogin';

/**
 * .what = one device-code login that keyrack started, and that a re-run may redeem
 * .why = keyrack makes the sso-oidc calls itself, so no process waits for the approval; the
 *        re-run needs the device code and the client registration to ask aws for the token
 *
 * .note = `deviceCode` and `clientSecret` are secrets. the record lives only in this user's own
 *         `0700` dir, at `0600`, and is removed once the login ends — redeemed, declined, or expired
 */
export interface AwsSsoDeviceLogin {
  startedAt: IsoTimeStamp;
  expiresAt: IsoTimeStamp;
  intervalSeconds: number;
  askedAt: IsoTimeStamp | null;
  verificationUri: string;
  verificationUriComplete: string;
  userCode: string;
  deviceCode: string;
  clientId: string;
  clientSecret: string;
  registrationExpiresAt: IsoTimeStamp;
  region: string;
  startUrl: string;
  sessionName: string | null;
}

/**
 * .what = the record path for one login target, and the name a redeem claims it under
 * .why = the same key and dir as the poller record, so one sso session has one login slot,
 *        whichever flow it takes
 */
const getOnePaths = (input: {
  target: string;
  configFile: string | null;
}): { record: string; redeem: string } => {
  const base = daoAwsSsoLoginInflight
    .getOnePaths(input)
    .record.replace(/\.json$/, '');
  return {
    record: `${base}.device.json`,
    redeem: `${base}.device.redeem.json`,
  };
};

/**
 * .what = claim the login slot by an exclusive create of the record
 * .why = of N racers, only one asks aws for a device code
 */
const findsertClaim = (input: { recordPath: string }): { claimed: boolean } => {
  daoAwsSsoLoginInflight.findsertDir();
  try {
    closeSync(openSync(input.recordPath, 'wx', 0o600));
    return { claimed: true };
  } catch (error) {
    if (isErrnoEexist(error)) return { claimed: false };
    throw error;
  }
};

/**
 * .what = write the record whole, via a temp name and a rename
 * .why = a reader never sees a torn record, so it never reads half a secret
 *
 * .note = the temp name is removed on any failure, so no copy of the secret is left
 */
const upsert = (input: {
  recordPath: string;
  record: AwsSsoDeviceLogin;
}): void => {
  daoAwsSsoLoginInflight.findsertDir();
  const tempPath = `${input.recordPath}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
  try {
    writeFileSync(tempPath, JSON.stringify(input.record), {
      mode: 0o600,
      flag: 'wx',
    });
    renameSync(tempPath, input.recordPath);
  } catch (error) {
    delFileSync({ path: tempPath });
    throw error;
  }
};

/**
 * .what = parse json, or `null` when the text is not json
 * .why = a claim with no body yet, or a torn foreign file, is a known case, never a fault
 */
const asJsonOrNull = (input: { content: string }): unknown => {
  try {
    return JSON.parse(input.content);
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
};

/**
 * .what = read the record at one path, if one is there
 * .returns
 *   - `null` when no file exists
 *   - `'claimed'` when the file has no record keyrack wrote (a bare claim, or a foreign file)
 *   - the record otherwise
 */
const getOneAt = (input: {
  path: string;
}): AwsSsoDeviceLogin | 'claimed' | null => {
  const contentRaw = getFileContentOrNull({ path: input.path });
  if (contentRaw === null) return null;
  const parsed = asJsonOrNull({ content: contentRaw.trim() });
  return isAwsSsoDeviceLogin(parsed) ? parsed : 'claimed';
};

/**
 * .what = read the slot: the record, a bare claim, a redeem in flight, or none
 * .why = a re-run that finds a peer mid-redeem must wait for it, never start a fresh login
 */
const getOne = (input: {
  target: string;
  configFile: string | null;
}):
  | { status: 'absent' }
  | { status: 'claimed'; writtenAtMs: number | null }
  | { status: 'redeem-claimed'; claimedAtMs: number }
  | { status: 'found'; record: AwsSsoDeviceLogin } => {
  const paths = getOnePaths(input);
  const found = getOneAt({ path: paths.record });
  if (found === 'claimed')
    return {
      status: 'claimed',
      writtenAtMs: getFileStatOrNull({ path: paths.record })?.mtimeMs ?? null,
    };
  if (found) return { status: 'found', record: found };
  // the claim's age is its ctime: a rename changes the ctime and leaves the mtime, so the mtime
  // would date the claim by when the record was written, minutes before the claim
  const redeemStat = getFileStatOrNull({ path: paths.redeem });
  if (redeemStat)
    return { status: 'redeem-claimed', claimedAtMs: redeemStat.ctimeMs };
  return { status: 'absent' };
};

/**
 * .what = claim the record for one redeem, by a rename of it to the redeem name
 * .why = a rename is atomic; of N re-runs, one moves the record and the rest find it gone, so
 *        aws is asked once per interval no matter how many callers re-run at once
 *
 * .returns the record the claimer now owns, or `null` when a peer took it first
 */
const findsertRedeemClaim = (input: {
  target: string;
  configFile: string | null;
}): { record: AwsSsoDeviceLogin } | null => {
  daoAwsSsoLoginInflight.findsertDir();
  const paths = getOnePaths(input);
  try {
    renameSync(paths.record, paths.redeem);
  } catch (error) {
    if (isErrnoEnoent(error)) return null;
    throw error;
  }
  const record = getOneAt({ path: paths.redeem });
  if (record && record !== 'claimed') return { record };

  // a file with no record keyrack wrote is dropped, never redeemed
  delFileSync({ path: paths.redeem });
  return null;
};

/**
 * .what = hand the claimed record back to the slot, with what the ask learned
 * .why = an unapproved code, a slow down, or an unreachable aws leaves the login alive; the next
 *        re-run must find it, with the time of the last ask and the interval aws asked for
 *
 * .note = a link, never a rename: if a peer has claimed the slot meanwhile, the link fails and the
 *         peer's record stands; this claim is then dropped
 */
const setRedeemReturned = (input: {
  target: string;
  configFile: string | null;
  record: AwsSsoDeviceLogin;
}): { returned: boolean } => {
  const paths = getOnePaths(input);
  upsert({ recordPath: paths.redeem, record: input.record });
  try {
    linkSync(paths.redeem, paths.record);
    return { returned: true };
  } catch (error) {
    if (!isErrnoEexist(error)) throw error;
    return { returned: false };
  } finally {
    delFileSync({ path: paths.redeem });
  }
};

/**
 * .what = remove the redeem claim alone
 * .why = a redeem that ends the login (a token, a decline, an expiry) drops the secret in it,
 *        and leaves the slot to a peer that may have claimed it meanwhile
 */
const delRedeemClaim = (input: {
  target: string;
  configFile: string | null;
}): void => delFileSync({ path: getOnePaths(input).redeem });

/**
 * .what = remove every file of this login: the record, a bare claim, and a redeem claim
 * .why = the record has a secret in it; once the login ends, no copy of it may stay on disk
 */
const del = (input: { target: string; configFile: string | null }): void => {
  const paths = getOnePaths(input);
  delFileSync({ path: paths.record });
  delFileSync({ path: paths.redeem });
};

export const daoAwsSsoDeviceLogin = {
  getOnePaths,
  findsertClaim,
  upsert,
  getOne,
  findsertRedeemClaim,
  setRedeemReturned,
  delRedeemClaim,
  del,
};
