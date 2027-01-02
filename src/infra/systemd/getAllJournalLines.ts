import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';

import { spawnSync } from 'node:child_process';

/**
 * .what = what was written to this person's journal under one identifier, the last lines of it, in order
 * .why = a process that outlives whoever started it has no other place for its words
 *
 * .note = `refused` is a box whose journal cannot be asked; a journal that has no such line gives none
 */
export const getAllJournalLines = (input: {
  identifier: string;

  /** how many at the most, the newest ones */
  most: number;
}): { kind: 'lines'; lines: string[] } | { kind: 'refused'; cause: string } => {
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
      kind: 'refused',
      cause:
        asErrnoCode({ error: asked.error }) === 'ENOENT'
          ? 'this box has no journal'
          : `the journal could not be asked, ${asked.error.message}`,
    };
  if (asked.status !== 0)
    return {
      kind: 'refused',
      cause: `the journal said ${asked.stderr.toString('utf8').trim() || `exit ${asked.status}`}`,
    };
  const text = asked.stdout.toString('utf8').replace(/\n$/, '');
  return { kind: 'lines', lines: text === '' ? [] : text.split('\n') };
};
