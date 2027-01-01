import { delFileSync } from '@src/infra/filesystem/delFileSync';

import { randomBytes } from 'node:crypto';
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

/**
 * .what = write the sso token file, where the aws cli and the sdks look for it
 * .why = a device-code login that keyrack redeems must leave the token exactly where
 *        `aws sso login` would, so every reader takes it as its own
 *
 * .note = a temp name, then a rename: a reader never sees a torn token
 * .note = the file is `0600` and the dir is made `0700` when absent, as the aws cli makes them;
 *         an extant dir is left as its owner set it
 */
const set = (input: { path: string; content: string }): void => {
  mkdirSync(dirname(input.path), { recursive: true, mode: 0o700 });
  const tempPath = `${input.path}.keyrack.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
  try {
    writeFileSync(tempPath, input.content, { mode: 0o600, flag: 'wx' });
    renameSync(tempPath, input.path);
  } catch (error) {
    delFileSync({ path: tempPath });
    throw error;
  }
};

export const daoAwsSsoTokenCache = { set };
