import {
  asIsoTimeStamp,
  type IsoTimeStamp,
  toMilliseconds,
  toMillisecondsSinceEpoch,
} from 'iso-time';

import { getHostUptimeMsOrNull } from '@src/infra/host/getHostUptimeMsOrNull';

import { getAllMechInvocationsAlive } from './getAllMechInvocationsAlive';

/**
 * .what = an invocation that is alive: what it runs, on what, for whom, and since when
 */
export interface MechInvocationAliveSince {
  slug: string;
  skill: string;
  trigg: string;

  /** null for a call by hand: what a person typed may have a secret in it */
  invoke: string | null;
  trigg8: string | null;
  clone: string | null;

  /** null on a box that can't say how long ago it booted */
  since: IsoTimeStamp | null;
}

/**
 * .what = each invocation of a worktree that isn't over, with since when; the oldest first
 * .why = one that hangs is on no ledger yet, so whoever wonders why naught comes sees it here (F218)
 */
export const getAllMechInvocationsAliveSince = (
  input: { now: IsoTimeStamp },
  context: { runtime: string | null },
): MechInvocationAliveSince[] => {
  const uptimeMs = getHostUptimeMsOrNull();
  const nowMs = toMillisecondsSinceEpoch(input.now);
  return getAllMechInvocationsAlive(context)
    .sort((a, b) => toMilliseconds(a.born) - toMilliseconds(b.born))
    .flatMap(({ born, slug, skill, trigg, invoke, trigg8, clone }) => [
      {
        slug,
        skill,
        trigg,
        trigg8,
        clone,
        invoke: trigg === 'call' ? null : invoke,
        since:
          uptimeMs === null
            ? null
            : asIsoTimeStamp(
                new Date(nowMs - Math.max(0, uptimeMs - toMilliseconds(born))),
              ),
      },
    ]);
};
