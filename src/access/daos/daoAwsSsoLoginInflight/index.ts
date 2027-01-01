import { ConstraintError } from 'helpful-errors';
import type { IsoTimeStamp } from 'iso-time';

import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { getFileStatOrNull } from '@src/infra/filesystem/getFileStatOrNull';
import { isErrnoEexist } from '@src/infra/filesystem/isErrnoEexist';
import { getTempDir } from '@src/infra/getTempDir';

import { createHash } from 'node:crypto';
import {
  closeSync,
  lstatSync,
  mkdirSync,
  openSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { isAwsSsoLoginInflight } from './isAwsSsoLoginInflight';
import { isAwsSsoLoginInflightExpected } from './isAwsSsoLoginInflightExpected';

/**
 * .what = the record of one `aws sso login` that a keyrack process started and may have left
 *         to poll in the background
 * .why = a robot's unlock prints the code and exits; the aws cli poller it leaves behind is the
 *        only thing that can receive the token. a re-run must find it — to re-render its code
 *        rather than mint a second one, or to learn it has expired
 */
export interface AwsSsoLoginInflight {
  pid: number;
  startedAt: IsoTimeStamp;
}

/**
 * .what = the record a caller judged spent, which a delete must still find before it removes
 * .why = a poller record is named by its pid and start; a bare claim, which has no pid yet, by
 *        the time it was written
 */
export type AwsSsoLoginInflightExpected =
  | AwsSsoLoginInflight
  | { claimWrittenAtMs: number };

/**
 * .what = the record path and log path for one login target
 * .why = keyed by the sso login target and the config file it resolves in; the token cache the
 *        login fills is box-wide and per sso session, so every keyrack process whose profile
 *        shares one session shares one login
 *
 * .note = `target` is the cast of `asAwsSsoLoginTarget` — an sso session, a start url, or a
 *         lone profile
 */
const getOnePaths = (input: {
  target: string;
  configFile: string | null;
}): { base: string; record: string; log: string } => {
  const key = createHash('sha256')
    .update(`${input.configFile ?? '~/.aws/config'}::${input.target}`)
    .digest('hex')
    .slice(0, 16);
  // the base is the slot's one key; a peer dao derives its own suffixed names from it
  const base = join(getOneDir(), `keyrack.sso-login.${key}`);
  return { base, record: `${base}.json`, log: `${base}.log` };
};

/**
 * .what = the dir that holds every login record and log of this user
 * .why = a user's own dir, never the shared temp dir itself: on a box with no XDG_RUNTIME_DIR the
 *        temp dir is a shared `/tmp`, where any local user could plant a record and a log at a
 *        computable path, and keyrack would render that user's sign-in url and code as its own
 */
const getOneDir = (): string => {
  const uid = process.getuid?.();
  return join(
    getTempDir(),
    uid === undefined ? 'keyrack.sso-login' : `keyrack.sso-login.${uid}`,
  );
};

/**
 * .what = create this user's login dir, or find it, and refuse one this user does not own alone
 * .why = every record and log is trusted only because no other user can write in this dir; so the
 *        dir must be a real dir (no symlink), owned by this uid, with no group or other access
 *
 * .note = called before any record is read or claimed; a foreign dir halts the login loud
 */
const findsertDir = (): { dir: string } => {
  const dir = getOneDir();
  try {
    mkdirSync(dir, { mode: 0o700 });
  } catch (error) {
    if (!isErrnoEexist(error)) throw error;
  }
  const stat = lstatSync(dir);
  const uid = process.getuid?.();
  const isOwnDir =
    stat.isDirectory() &&
    !stat.isSymbolicLink() &&
    (uid === undefined || stat.uid === uid) &&
    (process.platform === 'win32' || (stat.mode & 0o077) === 0);
  if (!isOwnDir)
    throw new ConstraintError(
      "the sso login dir is not this user's own; keyrack will not read it",
      {
        dir,
        uid: uid ?? null,
        owner: stat.uid,
        mode: `0${(stat.mode & 0o777).toString(8)}`,
        hint: `if you made it, delete the dir ${dir} so keyrack can recreate it; if not, report it — another user may have planted it`,
      },
    );
  return { dir };
};

/**
 * .what = claim the login slot by an exclusive create of the record
 * .why = the claim lands BEFORE the spawn, so of N racers only one spawns a poller
 */
const findsertClaim = (input: { recordPath: string }): { claimed: boolean } => {
  // a claim lands only in this user's own dir
  findsertDir();
  try {
    closeSync(openSync(input.recordPath, 'wx', 0o600));
    return { claimed: true };
  } catch (error) {
    if (isErrnoEexist(error)) return { claimed: false };
    throw error;
  }
};

/**
 * .what = write the claimed record, once the poller's pid is known
 * .why = the pid is what a re-run checks to learn whether the code it would re-render still lives
 */
const upsert = (input: { recordPath: string; record: AwsSsoLoginInflight }) =>
  writeFileSync(input.recordPath, JSON.stringify(input.record), {
    mode: 0o600,
  });

/**
 * .what = read the record, if one is there
 * .returns
 *   - `null` when no record exists
 *   - `'claimed'` when a peer has claimed the slot and not yet written its pid
 *   - the record otherwise
 */
const getOne = (input: {
  recordPath: string;
}): AwsSsoLoginInflight | 'claimed' | null => {
  // one read, no existence check before it: a peer may delete the record at any instant, and a
  // record that vanished reads as absent, never as a fault
  const contentRaw = getFileContentOrNull({ path: input.recordPath });
  if (contentRaw === null) return null;
  const content = contentRaw.trim();
  if (!content) return 'claimed';
  const parsed = asJsonOrNull({ content });

  // a torn write, or a shape the dao never wrote, reads as a bare claim: it ages out to stale
  // and is cleared, and its pid is never trusted
  return isAwsSsoLoginInflight(parsed) ? parsed : 'claimed';
};

/**
 * .what = parse json, or `null` when the text is not json
 * .why = a claimer mid-write leaves a torn record; that is a known state, never a fault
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
 * .what = when the record was last written, in epoch ms
 * .why = a bare claim has no pid; its write time is what names it to a later compare-and-delete
 */
const getOneWrittenAtMs = (input: { recordPath: string }): number | null =>
  getFileStatOrNull({ path: input.recordPath })?.mtimeMs ?? null;

/**
 * .what = how long ago the record was last written
 * .why = a claim that never gains a pid (its claimer died mid-spawn) must not hold the slot
 */
const getOneAgeMs = (input: { recordPath: string }): number | null => {
  const writtenAtMs = getOneWrittenAtMs(input);
  return writtenAtMs === null ? null : Date.now() - writtenAtMs;
};

/**
 * .what = remove the record, only if it is still the one the caller judged spent
 * .why = frees the slot once a login ends, so the next cold session starts a fresh one; the
 *        compare keeps a peer's fresh claim or live poller from a wipe by a caller that read
 *        the slot a moment before the peer took it
 *
 * .note = the poller's log stays: a peer that watches the same poller reads its last words
 *         after this delete, and the next spawn replaces the log before it writes
 * .note = the re-read and the remove are two calls, so a peer that re-claims between them in
 *         the same instant can still be wiped; the window shrinks from a whole watch tick to
 *         the gap between two syscalls
 */
const del = (input: {
  target: string;
  configFile: string | null;
  expect: AwsSsoLoginInflightExpected;
}): { deleted: boolean } => {
  const paths = getOnePaths(input);
  const isExpected = isAwsSsoLoginInflightExpected({
    found: getOne({ recordPath: paths.record }),
    writtenAtMs: getOneWrittenAtMs({ recordPath: paths.record }),
    expect: input.expect,
  });
  if (!isExpected) return { deleted: false };
  rmSync(paths.record, { force: true });
  return { deleted: true };
};

export const daoAwsSsoLoginInflight = {
  getOnePaths,
  findsertDir,
  findsertClaim,
  upsert,
  getOne,
  getOneAgeMs,
  getOneWrittenAtMs,
  del,
};
