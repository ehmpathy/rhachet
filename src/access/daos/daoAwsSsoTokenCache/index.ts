import { asIsoTimeStamp, type IsoTimeStamp } from 'iso-time';

import { getFileStatOrNull } from '@src/infra/filesystem/getFileStatOrNull';
import { setFileAtomic } from '@src/infra/setFileAtomic';

import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

/**
 * .what = write the sso token file, where the aws cli and the sdks look for it
 * .why = a device-code login that keyrack redeems must leave the token exactly where
 *        `aws sso login` would, so every reader takes it as its own
 *
 * .note = `setFileAtomic` writes a temp name, then a rename: a reader never sees a torn token
 * .note = the file is `0600` and the dir is made `0700` when absent, as the aws cli makes them;
 *         an extant dir is left as its owner set it
 */
const set = (input: { path: string; content: string }): void => {
  mkdirSync(dirname(input.path), { recursive: true, mode: 0o700 });
  setFileAtomic(input, { mode: 0o600 });
};

/**
 * .what = when the sso token file was last written, or null if there is none
 * .why = a token written since a login began is that login's approval, whoever redeemed it
 */
const getOneWrittenAt = (input: { path: string }): IsoTimeStamp | null => {
  const stat = getFileStatOrNull({ path: input.path });
  if (!stat) return null;
  return asIsoTimeStamp(new Date(stat.mtimeMs));
};

export const daoAwsSsoTokenCache = { set, getOneWrittenAt };
