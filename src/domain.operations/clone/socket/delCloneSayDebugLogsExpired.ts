import { readdirSync, unlinkSync } from 'fs';
import { join } from 'path';

import { getCloneTraceSink } from '@src/domain.operations/clone/getCloneTraceSink';
import { isErrnoEnoent } from '@src/infra/filesystem/isErrnoEnoent';
import { withAbsentAsNull } from '@src/infra/withAbsentAsNull';

import { asCloneSayDebugLogDay } from './asCloneSayDebugLogDay';
import { asErrorMessage } from './asErrorMessage';
import { getCloneSayDebugLogDayCutoff } from './getCloneSayDebugLogDayCutoff';
import { CLONE_SAY_DEBUG_DIR_REL } from './getCloneSayDebugLogPath';

/**
 * .what = remove every `debug.YYYY-MM-DD.log` regular file whose day is before the ttl cutoff
 * .why = nothing else retires a day, and each log runs hundreds of MB; the writer calls this so every
 *   worktree bounds its own dir. idempotent: a re-run finds naught expired
 *
 * .note = touches only regular files whose whole name parses; never a dir, a symlink, `daemon.*.log`,
 *   or today
 * .note = to keep a day by hand, rename it off the pattern (e.g. `debug.2026-11-01.keep.log`); the name
 *   is the only key, so a name that does not parse is never ours to remove
 * .note = never throws on a runtime fault, for a valid `ttlDays` (an integer of 1 or more) and a valid `at`;
 *   the cutoff op refuses the rest, since a ttl below 1 could expire today and an invalid date would
 *   expire every day. an absent dir (`ENOENT`, or `ENOTDIR` when a path part is a file) has naught to
 *   prune, and a file a peer removed first (`ENOENT`) is done; both are silent. any other fault is
 *   traced to the operator sink and the file stays
 * .note = `unlinkFile` is injected so a clamp can play a peer that removed the file first, which a real
 *   dir cannot stage between the list and the unlink
 */
export const delCloneSayDebugLogsExpired = (
  input: { repoPath: string; at: Date; ttlDays: number },
  context?: {
    traceToStderr?: (line: string) => void;
    unlinkFile?: (path: string) => void;
  },
): { deleted: string[] } => {
  const dir = join(input.repoPath, CLONE_SAY_DEBUG_DIR_REL);
  const cutoff = getCloneSayDebugLogDayCutoff({
    at: input.at,
    ttlDays: input.ttlDays,
  });
  const traceToStderr = (line: string): void =>
    (context?.traceToStderr ?? getCloneTraceSink())(line);

  // list the dir; absent reads as empty, any other fault is traced
  const entries = (() => {
    try {
      return (
        withAbsentAsNull({
          read: () => readdirSync(dir, { withFileTypes: true }),
        }) ?? []
      );
    } catch (error) {
      traceToStderr(
        `😶 clone say debug log prune skipped the dir — the say stands, old logs stay; check the dir's read permission: ${asErrorMessage(error)}\n`,
      );
      return [];
    }
  })();

  // unlink each expired regular file
  // .note = deliberate mutation — `deleted` collects what each effectful unlink removed
  const deleted: string[] = [];
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const day = asCloneSayDebugLogDay({ filename: entry.name });
    if (day === null) continue;
    if (day >= cutoff) continue;
    const path = join(dir, entry.name);
    try {
      (context?.unlinkFile ?? unlinkSync)(path);
      deleted.push(path);
    } catch (error) {
      if (isErrnoEnoent(error)) continue;
      traceToStderr(
        `😶 clone say debug log prune skipped a file — the say stands, the file stays; check the dir's write permission: ${asErrorMessage(error)}\n`,
      );
    }
  }
  return { deleted };
};
