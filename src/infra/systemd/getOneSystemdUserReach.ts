import { MalfunctionError } from 'helpful-errors';
import type { IsoDuration } from 'iso-time';

import { asErrorHeadlineLessGlyph } from '@src/infra/errors/asErrorHeadlineLessGlyph';
import { getFileStatOrNull } from '@src/infra/filesystem/getFileStatOrNull';

import { userInfo } from 'node:os';
import { join } from 'node:path';
import { execSystemctlUser } from './execSystemctlUser';

/** where logind keeps one empty file per person whose systemd stays up with no login of theirs */
const LINGER_DIR = '/var/lib/systemd/linger';

/**
 * .what = whether a person's own systemd wakes units on this box, and for how long
 *
 * .note = `always`: with no login of theirs too
 * .note = `login`: till their last logout
 * .note = `none`: it can't be asked, and `why` has its own words
 * .note = `silentFor`: that wait went by with no answer, so it may be able to, and busy; null where it did answer,
 *   or can't be asked
 */
export type SystemdUserReach =
  | { word: 'always' | 'login'; why: null }
  | { word: 'none'; why: string; silentFor: IsoDuration | null };

/**
 * .what = can this box wake a unit of this person's? and if not, why
 * .why = a container has no systemd, and a cloud box none past a logout. each is said, never found out by a
 *   cron that didn't run
 */
export const getOneSystemdUserReach = async (context: {
  path: string;
  wait: IsoDuration;
}): Promise<SystemdUserReach> => {
  const answer = await execSystemctlUser({
    args: ['show', '-p', 'Version', '--value'],
    ...context,
  }).catch((error: unknown) => {
    if (error instanceof MalfunctionError) return error;
    throw error;
  });
  if (answer instanceof MalfunctionError) {
    const stderr: unknown = answer.metadata?.['stderr'];
    return {
      word: 'none',
      why:
        typeof stderr === 'string' && stderr.length > 0
          ? stderr
          : asErrorHeadlineLessGlyph({ error: answer }),

      // the one that is late alone says how long it was waited for
      silentFor: answer.metadata?.['wait'] ? context.wait : null,
    };
  }
  return {
    word: getFileStatOrNull({ path: join(LINGER_DIR, userInfo().username) })
      ? 'always'
      : 'login',
    why: null,
  };
};
