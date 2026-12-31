import { ConstraintError } from 'helpful-errors';
import { type IsoTimeStamp, now, sleep } from 'iso-time';

import { daoAwsSsoLoginInflight } from '@src/access/daos/daoAwsSsoLoginInflight';

import type { ChildProcess } from 'node:child_process';
import { asAwsSsoLoginSpawnError } from './asAwsSsoLoginSpawnError';
import {
  AWS_SSO_LOGIN_CLAIM_STALE_MS,
  AWS_SSO_LOGIN_POLL_MS,
  AWS_SSO_LOGIN_RECORD_STALE_MS,
  AWS_SSO_LOGIN_SLOT_WAIT_MS,
} from './awsSsoLoginBounds';
import { emitAwsSsoLoginPriorExpired } from './emitAwsSsoLoginPriorExpired';
import { getOneAwsSsoLoginLog } from './getOneAwsSsoLoginLog';
import { isAwsSsoLoginClaimStale } from './isAwsSsoLoginClaimStale';
import { isAwsSsoLoginRecordStale } from './isAwsSsoLoginRecordStale';
import { isAwsSsoLoginSuccess } from './isAwsSsoLoginSuccess';
import { isPidAlive } from './isPidAlive';
import { spawnAwsSsoLoginPoller } from './spawnAwsSsoLoginPoller';

/**
 * .what = find the login in flight for this target, or claim the slot and start one
 * .why = one code per target per box: a racer re-renders the claimed code, never mints its own
 */
export const genAwsSsoLoginWatched = async (input: {
  profileName: string;
  configFile: string | null;
  slot: { target: string; configFile: string | null };
  flow: 'browser' | 'device-code';
  boundMs: number;
  indent: string;
}): Promise<{
  pid: number;
  startedAt: IsoTimeStamp;
  child: ChildProcess | null;
}> => {
  // trust no record or log until the dir that holds them is proven this user's own
  daoAwsSsoLoginInflight.findsertDir();
  const paths = daoAwsSsoLoginInflight.getOnePaths(input.slot);

  // .note = deliberate loop: each pass either returns, or clears the obstacle it found
  const attempts = AWS_SSO_LOGIN_SLOT_WAIT_MS / AWS_SSO_LOGIN_POLL_MS;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const found = daoAwsSsoLoginInflight.getOne({ recordPath: paths.record });

    // a peer claimed the slot and has not yet written its pid
    if (found === 'claimed') {
      const claimWrittenAtMs = daoAwsSsoLoginInflight.getOneWrittenAtMs({
        recordPath: paths.record,
      });
      const ageMs = daoAwsSsoLoginInflight.getOneAgeMs({
        recordPath: paths.record,
      });
      if (
        isAwsSsoLoginClaimStale({
          ageMs,
          staleMs: AWS_SSO_LOGIN_CLAIM_STALE_MS,
        })
      ) {
        if (claimWrittenAtMs !== null)
          daoAwsSsoLoginInflight.del({
            ...input.slot,
            expect: { claimWrittenAtMs },
          });
        continue;
      }
      await sleep(AWS_SSO_LOGIN_POLL_MS);
      continue;
    }

    // a record older than any code can live: its pid may be recycled, so trust it no more
    const isRecordStale =
      !!found &&
      isAwsSsoLoginRecordStale({
        startedAt: found.startedAt,
        until: now(),
        staleMs: AWS_SSO_LOGIN_RECORD_STALE_MS,
      });
    if (isRecordStale) {
      daoAwsSsoLoginInflight.del({ ...input.slot, expect: found });
      continue;
    }

    // a poller lives: watch it, rather than mint a second code
    if (found && isPidAlive({ pid: found.pid }))
      return { pid: found.pid, startedAt: found.startedAt, child: null };

    // a poller ended: an approved one needs no word; an unapproved one expired
    if (found) {
      const outputPrior = getOneAwsSsoLoginLog({ logPath: paths.log });
      if (!isAwsSsoLoginSuccess({ output: outputPrior }))
        emitAwsSsoLoginPriorExpired({ indent: input.indent });
      daoAwsSsoLoginInflight.del({ ...input.slot, expect: found });
      continue;
    }

    // no record: claim the slot, then spawn
    const { claimed } = daoAwsSsoLoginInflight.findsertClaim({
      recordPath: paths.record,
    });
    if (!claimed) continue;
    const claimWrittenAtMs = daoAwsSsoLoginInflight.getOneWrittenAtMs({
      recordPath: paths.record,
    });
    const spawned = await spawnAwsSsoLoginPoller({
      profileName: input.profileName,
      configFile: input.configFile,
      logPath: paths.log,
      flow: input.flow,
      boundMs: input.boundMs,
    });
    if (!spawned.child) {
      if (claimWrittenAtMs !== null)
        daoAwsSsoLoginInflight.del({
          ...input.slot,
          expect: { claimWrittenAtMs },
        });
      throw asAwsSsoLoginSpawnError({
        profileName: input.profileName,
        error: spawned.error,
      });
    }
    const startedAt = now();
    daoAwsSsoLoginInflight.upsert({
      recordPath: paths.record,
      record: { pid: spawned.pid, startedAt },
    });
    return { pid: spawned.pid, startedAt, child: spawned.child };
  }

  // the slot never came free within the slot wait
  throw new ConstraintError(
    'another sso login holds the slot for this sso session',
    {
      profileName: input.profileName,
      target: input.slot.target,
      recordPath: paths.record,
      hint: `wait for it to finish, or, if no keyrack process runs, remove its record: rm ${paths.record}`,
    },
  );
};
