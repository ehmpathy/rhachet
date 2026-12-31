import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';

import { spawnSync } from 'node:child_process';

/**
 * .what = what was written to this person's journal under one identifier, the last lines of it, in order
 * .why = a process that outlives whoever started it has no other place for its words
 *
 * .note = `none` says why there are no lines, where this box has no journal that can be asked
 */
export const getAllJournalLines = (input: {
  identifier: string;

  /** how many at the most, the newest ones */
  most: number;
}): { lines: string[]; none: string | null } => {
  const asked = spawnSync(
    'journalctl',
    [
      '--user',
      '--no-pager',
      '--quiet',
      '--output',
      'cat',
      '--lines',
      String(input.most),
      '--identifier',
      input.identifier,
    ],
    { maxBuffer: 64 * 1024 * 1024 },
  );
  if (asked.error)
    return {
      lines: [],
      none:
        asErrnoCode({ error: asked.error }) === 'ENOENT'
          ? 'this box has no journal'
          : `the journal could not be asked, ${asked.error.message}`,
    };
  if (asked.status !== 0)
    return {
      lines: [],
      none: `the journal said ${asked.stderr.toString('utf8').trim() || `exit ${asked.status}`}`,
    };
  const text = asked.stdout.toString('utf8').replace(/\n$/, '');
  return { lines: text === '' ? [] : text.split('\n'), none: null };
};
