import {
  asIsoTimeStamp,
  type IsoDurationShape,
  type IsoTimeStamp,
} from 'iso-time';

import { daoAwsSsoLoginInflight } from '@src/access/daos/daoAwsSsoLoginInflight';
import { delFileSync } from '@src/infra/filesystem/delFileSync';
import { getFileStatOrNull } from '@src/infra/filesystem/getFileStatOrNull';
import { isErrnoEexist } from '@src/infra/filesystem/isErrnoEexist';
import { isErrnoEnoent } from '@src/infra/filesystem/isErrnoEnoent';

import { createHash, randomBytes } from 'node:crypto';
import {
  closeSync,
  fstatSync,
  linkSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  type Stats,
  writeFileSync,
  writeSync,
} from 'node:fs';
import { basename, dirname, join } from 'node:path';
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
  /** how long a caller must wait between two asks of aws; `{ seconds }`, as aws counts it */
  interval: IsoDurationShape;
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
 * .what = the login slot of one sso session on this box: every file of the device flow keys on it
 * .why = each writer takes the slot, never a path, so no caller can name a file it did not judge
 */
export type AwsSsoDeviceLoginSlot = {
  target: string;
  configFile: string | null;
};

/**
 * .what = the identity of one file of the slot, as a read or a claim saw it
 * .why = every removal and every hand-back names the very file it judged by this stamp, so a file
 *        a peer put at the same name since — a fresh claim, a fresh record, a handed-back record —
 *        is never the one removed
 *
 * .note = the inode, the mtime, and the content all survive a rename, so the stamp still names a
 *         file once it is moved aside
 * .note = the content hash is what tells two files apart where the inode and the mtime cannot: the
 *         kernel reuses a freed inode at once, and the mtime ticks at a coarse grain, so a fresh
 *         claim made just after a reap may bear both; each claim carries a nonce, and each record
 *         its own code and ask time, so no two files of a slot share a content
 */
export type AwsSsoDeviceLoginStamp = {
  ino: number;
  mtimeMs: number;
  hash: string;
};

/**
 * .what = the record path for one login target, and the name a redeem claims it under
 * .why = the same key and dir as the poller record, so one sso session has one login slot,
 *        whichever flow it takes
 *
 * .note = a read only: an error names these paths for the human, and no writer takes one back
 */
const getOnePaths = (
  input: AwsSsoDeviceLoginSlot,
): { record: string; redeem: string } => {
  const { base } = daoAwsSsoLoginInflight.getOnePaths(input);
  return {
    record: `${base}.device.json`,
    redeem: `${base}.device.redeem.json`,
  };
};

/** the stamp of a file, from its stat and its content */
const asStamp = (input: {
  stat: Stats;
  content: string;
}): AwsSsoDeviceLoginStamp => ({
  ino: input.stat.ino,
  mtimeMs: input.stat.mtimeMs,
  hash: createHash('sha256').update(input.content).digest('hex').slice(0, 16),
});

/** whether two stamps name one file */
const isStampSame = (input: {
  found: AwsSsoDeviceLoginStamp | null;
  stamp: AwsSsoDeviceLoginStamp;
}): boolean =>
  input.found !== null &&
  input.found.ino === input.stamp.ino &&
  input.found.mtimeMs === input.stamp.mtimeMs &&
  input.found.hash === input.stamp.hash;

/**
 * .what = read a file, its stat, and its stamp, all from one open; or `null` when none is there
 * .why = the stat and the content come from one open file, so the stamp names what was read
 */
const getOneFileAt = (input: {
  path: string;
}): { stat: Stats; content: string; stamp: AwsSsoDeviceLoginStamp } | null => {
  const fd = getOneOpenOrNull({ path: input.path });
  if (fd === null) return null;
  try {
    const stat = fstatSync(fd);
    const content = readFileSync(fd, 'utf-8');
    return { stat, content, stamp: asStamp({ stat, content }) };
  } finally {
    closeSync(fd);
  }
};

/** open a file to read, or `null` when no file is at the path */
const getOneOpenOrNull = (input: { path: string }): number | null => {
  try {
    return openSync(input.path, 'r');
  } catch (error) {
    if (isErrnoEnoent(error)) return null;
    throw error;
  }
};

/**
 * .what = a name beside a slot file that this call alone owns
 * .why = a copy moved aside or written ahead is never at a name a peer reads or claims
 *
 * .note = each such name starts with the slot's stem, so `delCopiesIfStale` finds it after a kill
 * .note = the pid names the process and a nonce names the call, so two calls of one process never
 *         share a name, even were a dao operation made async
 */
const asOwnCopyPath = (input: {
  path: string;
  kind: 'spent' | 'started' | 'returned';
}): string =>
  input.path.replace(
    /\.json$/,
    `.${input.kind}.${process.pid}.${randomBytes(4).toString('hex')}.json`,
  );

/**
 * .what = claim the login slot by an exclusive create of the record
 * .why = of N racers, only one asks aws for a device code
 *
 * .note = the claim carries a nonce, so no two claims share a stamp, though the kernel may give a
 *         fresh claim the inode and the mtime of one just reaped
 * .returns the stamp of the claim, which the starter names when it writes its record over it
 */
const findsertClaim = (
  input: AwsSsoDeviceLoginSlot,
): { claimed: true; claim: AwsSsoDeviceLoginStamp } | { claimed: false } => {
  daoAwsSsoLoginInflight.findsertDir();
  const fd = getOneOpenExclusiveOrNull({ path: getOnePaths(input).record });
  if (fd === null) return { claimed: false };
  try {
    const nonce = randomBytes(8).toString('hex');
    writeSync(fd, nonce);
    return {
      claimed: true,
      claim: asStamp({ stat: fstatSync(fd), content: nonce }),
    };
  } finally {
    closeSync(fd);
  }
};

/** create a file to write, or `null` when a file is already at the path */
const getOneOpenExclusiveOrNull = (input: { path: string }): number | null => {
  try {
    return openSync(input.path, 'wx', 0o600);
  } catch (error) {
    if (isErrnoEexist(error)) return null;
    throw error;
  }
};

/**
 * .what = write a record whole at a name this process alone owns
 * .why = no reader reads that name, so the copy is whole before a link puts it in the slot
 *
 * .note = a failed write drops the partial copy, so no part of the secret is left; a kill mid-write
 *         leaves it for `delCopiesIfStale`
 */
const setOwnCopy = (input: {
  path: string;
  record: AwsSsoDeviceLogin;
}): void => {
  daoAwsSsoLoginInflight.findsertDir();
  try {
    writeFileSync(input.path, JSON.stringify(input.record), {
      mode: 0o600,
      flag: 'w',
    });
  } catch (error) {
    delFileSync({ path: input.path });
    throw error;
  }
};

/**
 * .what = link a file to a slot name, only if that name is free
 * .why = a link never replaces a file, so a peer's file at the name always stands
 *
 * .returns the stamp of the linked file, or `null` when a peer's file had the name
 */
const setLinkIfFree = (input: {
  from: string;
  to: string;
}): AwsSsoDeviceLoginStamp | null => {
  try {
    linkSync(input.from, input.to);
  } catch (error) {
    if (isErrnoEexist(error)) return null;
    throw error;
  }
  return getOneFileAt({ path: input.to })?.stamp ?? null;
};

/**
 * .what = remove the file at a slot name, only if it is the file the stamp names
 * .why = what is judged is what is deleted: a file a peer put at the name since the judgement stands
 *
 * .note = the file is moved to a name this process alone owns, then proven by its stamp; a file that
 *         is not the one named is linked back, or dropped if a peer wrote anew meanwhile
 * .note = a link back that fails for a cause other than a peer's new file drops the moved file and
 *         throws: no copy of a secret is left under a name no reader knows
 */
const delAtPathIfStamped = (input: {
  path: string;
  stamp: AwsSsoDeviceLoginStamp;
}): { deleted: boolean } => {
  // the file at the name now must be the one judged
  const atPath = getOneFileAt({ path: input.path });
  if (!isStampSame({ found: atPath?.stamp ?? null, stamp: input.stamp }))
    return { deleted: false };

  // move it aside, then prove the moved file is the judged one
  const spent = asOwnCopyPath({ path: input.path, kind: 'spent' });
  try {
    renameSync(input.path, spent);
  } catch (error) {
    if (isErrnoEnoent(error)) return { deleted: false };
    throw error;
  }
  try {
    const moved = getOneFileAt({ path: spent });
    if (isStampSame({ found: moved?.stamp ?? null, stamp: input.stamp }))
      return { deleted: true };

    // another file took the name in between: it goes back where it was
    try {
      linkSync(spent, input.path);
    } catch (error) {
      if (!isErrnoEexist(error)) throw error;
    }
    return { deleted: false };
  } finally {
    delFileSync({ path: spent });
  }
};

/**
 * .what = write the started record over the starter's own claim
 * .why = the starter owns the bare claim it took; its record is what a re-run redeems
 *
 * .note = the claim is named by its stamp: if a peer reaped it as stale and the slot was claimed
 *         anew, the record is not written, and the peer's code is the one the slot shows
 * .returns `written: false` when the claim was no longer the starter's
 */
const setRecord = (input: {
  slot: AwsSsoDeviceLoginSlot;
  claim: AwsSsoDeviceLoginStamp;
  record: AwsSsoDeviceLogin;
}): { written: boolean } => {
  const paths = getOnePaths(input.slot);
  const own = asOwnCopyPath({ path: paths.record, kind: 'started' });
  setOwnCopy({ path: own, record: input.record });
  try {
    const { deleted } = delAtPathIfStamped({
      path: paths.record,
      stamp: input.claim,
    });
    if (!deleted) return { written: false };
    return { written: setLinkIfFree({ from: own, to: paths.record }) !== null };
  } finally {
    delFileSync({ path: own });
  }
};

/**
 * .what = read a slot file and its stamp from one open, if one is there
 * .returns
 *   - `null` when no file exists
 *   - `'claimed'` when the file has no record keyrack wrote (a bare claim, or a foreign file)
 *   - the record otherwise
 *
 * .note = the stamp and the content come from one open file, so the stamp names what was read
 */
const getOneAt = (input: {
  path: string;
}): {
  found: AwsSsoDeviceLogin | 'claimed';
  stat: Stats;
  stamp: AwsSsoDeviceLoginStamp;
} | null => {
  const file = getOneFileAt(input);
  if (!file) return null;
  const parsed = asJsonOrNull({ content: file.content.trim() });
  return {
    found: isAwsSsoDeviceLogin(parsed) ? parsed : 'claimed',
    stat: file.stat,
    stamp: file.stamp,
  };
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
 * .what = the moment a redeem claim was taken: the ctime of the claim file
 * .why = a rename changes the ctime and leaves the mtime, so the mtime would date the claim by when
 *        the record was written, minutes before the claim
 *
 * .note = cast from the stat's ms count, never its `Date`: the `Date` of node's fs fails a cast's
 *         `instanceof Date` where it crosses a realm (a jest sandbox)
 */
const asRedeemClaimedAt = (input: { ctimeMs: number }): IsoTimeStamp =>
  asIsoTimeStamp(new Date(input.ctimeMs));

/**
 * .what = read the slot: the record, a bare claim, a redeem in flight, or none
 * .why = a re-run that finds a peer mid-redeem must wait for it, never start a fresh login
 *
 * .note = each file found carries its stamp, which any later removal of it must name
 */
const getOne = (
  input: AwsSsoDeviceLoginSlot,
):
  | { status: 'absent' }
  | {
      status: 'claimed';
      writtenAt: IsoTimeStamp;
      stamp: AwsSsoDeviceLoginStamp;
    }
  | {
      status: 'redeem-claimed';
      claimedAt: IsoTimeStamp;
      stamp: AwsSsoDeviceLoginStamp;
    }
  | {
      status: 'found';
      record: AwsSsoDeviceLogin;
      stamp: AwsSsoDeviceLoginStamp;
    } => {
  const paths = getOnePaths(input);
  const atRecord = getOneAt({ path: paths.record });
  if (atRecord?.found === 'claimed')
    return {
      status: 'claimed',
      writtenAt: asIsoTimeStamp(new Date(atRecord.stat.mtimeMs)),
      stamp: atRecord.stamp,
    };
  if (atRecord)
    return { status: 'found', record: atRecord.found, stamp: atRecord.stamp };
  const atRedeem = getOneFileAt({ path: paths.redeem });
  if (atRedeem)
    return {
      status: 'redeem-claimed',
      claimedAt: asRedeemClaimedAt(atRedeem.stat),
      stamp: atRedeem.stamp,
    };
  return { status: 'absent' };
};

/**
 * .what = claim the record the caller judged due, for one redeem, by a rename of it to the redeem name
 * .why = a rename is atomic; of N re-runs, one moves the record and the rest find it gone, so
 *        aws is asked once per interval no matter how many callers re-run at once
 *
 * .note = the record is named by the stamp the caller judged: a record a peer handed back since,
 *         with a fresh ask time, is put back and never redeemed early
 * .returns the record the claimer now owns, with the stamp of its claim; or `null` when a peer took
 *          it first, or the record is not the one judged
 */
const findsertRedeemClaim = (input: {
  slot: AwsSsoDeviceLoginSlot;
  stamp: AwsSsoDeviceLoginStamp;
}): { record: AwsSsoDeviceLogin; claim: AwsSsoDeviceLoginStamp } | null => {
  daoAwsSsoLoginInflight.findsertDir();
  const paths = getOnePaths(input.slot);
  try {
    renameSync(paths.record, paths.redeem);
  } catch (error) {
    if (isErrnoEnoent(error)) return null;
    throw error;
  }
  const claimed = getOneAt({ path: paths.redeem });
  if (!claimed) return null;
  const isJudged = isStampSame({ found: claimed.stamp, stamp: input.stamp });
  if (isJudged && claimed.found !== 'claimed')
    return { record: claimed.found, claim: claimed.stamp };

  // the judged file, but no record keyrack wrote: it is dropped, never redeemed
  if (isJudged) {
    delAtPathIfStamped({ path: paths.redeem, stamp: claimed.stamp });
    return null;
  }

  // not the file judged (a peer's fresh claim or record): it goes back to the slot as it was
  setLinkIfFree({ from: paths.redeem, to: paths.record });
  delAtPathIfStamped({ path: paths.redeem, stamp: claimed.stamp });
  return null;
};

/**
 * .what = hand the claimed record back to the slot, with what the ask learned
 * .why = an unapproved code, a slow down, or an unreachable aws leaves the login alive; the next
 *        re-run must find it, with the time of the last ask and the interval aws asked for
 *
 * .note = the updated record is written at a name this process alone owns, then linked into the
 *         slot: a link never replaces a file, so a peer's record that claimed the slot meanwhile
 *         stands; the redeem claim is then dropped by its stamp, so a fresh claim is never touched
 * .note = a link that fails for any other cause leaves the claim in place and throws: the only
 *         copy of the live code is never dropped on a fault, and a peer reaps it once stale
 * .returns `returned` with the stamp of the record now in the slot, or `returned: false` when a
 *          peer's record had the slot
 */
const setRedeemReturned = (input: {
  slot: AwsSsoDeviceLoginSlot;
  claim: AwsSsoDeviceLoginStamp;
  record: AwsSsoDeviceLogin;
}): { returned: true; stamp: AwsSsoDeviceLoginStamp } | { returned: false } => {
  const paths = getOnePaths(input.slot);
  const own = asOwnCopyPath({ path: paths.redeem, kind: 'returned' });
  setOwnCopy({ path: own, record: input.record });
  try {
    const stamp = setLinkIfFree({ from: own, to: paths.record });
    delAtPathIfStamped({ path: paths.redeem, stamp: input.claim });
    return stamp ? { returned: true, stamp } : { returned: false };
  } finally {
    delFileSync({ path: own });
  }
};

/**
 * .what = remove a bare start claim, only the one the stamp names
 * .why = a starter lets go of its own claim after a fault, and a peer reaps one judged stale; a
 *        fresh claim a peer took since either judgement stands, so two starters never mint two codes
 */
const delClaim = (input: {
  slot: AwsSsoDeviceLoginSlot;
  stamp: AwsSsoDeviceLoginStamp;
}): { deleted: boolean } =>
  delAtPathIfStamped({
    path: getOnePaths(input.slot).record,
    stamp: input.stamp,
  });

/**
 * .what = remove a redeem claim, only the one the stamp names
 * .why = an owner whose redeem ended the login drops the secret in its claim, and a peer reaps a
 *        claim judged stale; a fresh claim taken since either stands whole
 */
const delRedeemClaim = (input: {
  slot: AwsSsoDeviceLoginSlot;
  stamp: AwsSsoDeviceLoginStamp;
}): { deleted: boolean } =>
  delAtPathIfStamped({
    path: getOnePaths(input.slot).redeem,
    stamp: input.stamp,
  });

/**
 * .what = remove a record, only the one the stamp names
 * .why = a record judged dead (expired, too late, spent by a valid session) has a secret in it and
 *        goes; a fresh record a peer wrote since, or a record a peer handed back, stands
 */
const delRecord = (input: {
  slot: AwsSsoDeviceLoginSlot;
  stamp: AwsSsoDeviceLoginStamp;
}): { deleted: boolean } =>
  delAtPathIfStamped({
    path: getOnePaths(input.slot).record,
    stamp: input.stamp,
  });

/**
 * .what = remove every copy of the slot a killed run left, once older than a moment
 * .why = a run killed between a move aside and its delete, or mid-write of a copy, leaves a file
 *        with the device code and the client secret at a name no reader knows; no live run keeps
 *        such a copy past the claim bound, so one older than it is a dead run's
 *
 * .note = every copy starts with the slot's stem (`asOwnCopyPath`); the record and the redeem claim
 *         themselves are never swept here, since each has its own reap
 * .note = judged by the ctime: a move aside resets it, where the mtime would date a copy by the
 *         write of the record, minutes before the move
 */
const delCopiesIfStale = (input: {
  slot: AwsSsoDeviceLoginSlot;
  before: IsoTimeStamp;
}): { deleted: number } => {
  const paths = getOnePaths(input.slot);
  const dir = dirname(paths.record);
  const stem = basename(paths.record).replace(/\.json$/, '.');
  const names = readdirSync(dir).filter(
    (name) =>
      name.startsWith(stem) &&
      name !== basename(paths.record) &&
      name !== basename(paths.redeem),
  );
  const beforeMs = Date.parse(input.before);
  const stale = names.filter((name) => {
    const stat = getFileStatOrNull({ path: join(dir, name) });
    return stat !== null && stat.ctimeMs < beforeMs;
  });
  stale.forEach((name) => delFileSync({ path: join(dir, name) }));
  return { deleted: stale.length };
};

export const daoAwsSsoDeviceLogin = {
  getOnePaths,
  findsertClaim,
  setRecord,
  getOne,
  findsertRedeemClaim,
  setRedeemReturned,
  delClaim,
  delRedeemClaim,
  delRecord,
  delCopiesIfStale,
};
