import type { ContextCli } from '@src/domain.objects/ContextCli';
import { asRecordOrNull } from '@src/infra/asRecordOrNull';
import { withRepoMutex } from '@src/infra/lock/withRepoMutex';

import { join } from 'node:path';
import { asPrepareRhachetBare } from './asPrepareRhachetBare';
import { asPrepareRhachetBareReportLines } from './asPrepareRhachetBareReportLines';
import { getOnePackageJsonOrNull } from './getOnePackageJsonOrNull';
import { setOnePackageJson } from './setOnePackageJson';

/**
 * .what = rewrite a role-list `prepare:rhachet` entry to a bare `rhachet init`
 * .why = the repo actor record is the one list of roles (S7). a role list left in
 *        `prepare:rhachet` is a second one, which the next install would replay over the
 *        record — the very drift that re-linked a removed role (inventory.of=requirements.case=1)
 *
 * .note = runs on every `rhx init`, after the record converged, so the list this install
 *   replayed has already reached the record before it leaves the entry
 * .note = a converge, never a one-time migration, so it has no removal date: a role list comes
 *   back whenever a branch cut before the record merges, or a human types one, and each such
 *   list must leave on the next install
 * .note = a repo with no `package.json`, or no `prepare:rhachet` entry, is `ABSENT`; an entry
 *   already bare is `FOUND`; writes only on a change
 * .note = the read and the write take the `package.json` mutex, so a peer init's write to the
 *   same file is never dropped
 * .note = reads the `package.json` at the gitroot, as the record does, so an init from a subdir
 *   rewrites the entry the next install replays
 */
export const setPrepareRhachetBare = async (
  input: Record<string, never>,
  context: ContextCli,
): Promise<{
  effect: 'ABSENT' | 'FOUND' | 'UPDATED';
  command: { before: string; after: string } | null;
}> => {
  const result = await withRepoMutex(
    { repoPath: context.gitroot, path: join(context.gitroot, 'package.json') },
    async () => setPrepareRhachetBareWithinLock(input, context),
  );

  // report what changed, in the shape persistPrepareEntries uses
  //   .note = no lead blank: the block before it (the record) closes with one
  const lines = asPrepareRhachetBareReportLines(result);
  if (lines) console.log([...lines, ''].join('\n'));

  return result;
};

/**
 * .what = the read, the rewrite and the write, once the `package.json` mutex is held
 */
const setPrepareRhachetBareWithinLock = (
  _input: Record<string, never>,
  context: ContextCli,
): {
  effect: 'ABSENT' | 'FOUND' | 'UPDATED';
  command: { before: string; after: string } | null;
} => {
  const found = getOnePackageJsonOrNull({ dir: context.gitroot });
  if (!found) return { effect: 'ABSENT', command: null };

  const scripts = asRecordOrNull({ value: found.pkg.scripts });
  const before = scripts?.['prepare:rhachet'];
  if (typeof before !== 'string') return { effect: 'ABSENT', command: null };

  const after = asPrepareRhachetBare({ command: before });
  if (after === before) return { effect: 'FOUND', command: { before, after } };

  const pkgNext = {
    ...found.pkg,
    scripts: { ...scripts, 'prepare:rhachet': after },
  };
  setOnePackageJson({ pkgPath: found.pkgPath, pkg: pkgNext });
  return { effect: 'UPDATED', command: { before, after } };
};
