import { asIsoTimeStamp, type IsoTimeStamp, now } from 'iso-time';
import { given, then, when } from 'test-fns';
import { getUuid } from 'uuid-fns';

import { CloneOndisk } from '@src/domain.objects/CloneOndisk';
import { getHomeHash } from '@src/infra/host/getHomeHash';

import { isCloneProcessLive } from './isCloneProcessLive';

// a pid beyond linux pid_max never names a live process → a deterministic "dead"
const PID_DEAD = 2_147_483_646;

const genSampleClone = (input: {
  hostHash: string;
  hostPid: number;
  startedAt?: IsoTimeStamp;
}): CloneOndisk =>
  new CloneOndisk({
    serial: getUuid(),
    slug: null,
    actor: { repoPath: '/repo', exid: 'hash=aaa' },
    socketEligible: false,
    spawnedAt: asIsoTimeStamp('2026-08-10T00:00:00Z'),
    hostHash: input.hostHash,
    hostPid: input.hostPid,
    hostPidStartedAt: input.startedAt ?? now(),
    historyDir: '/repo/history',
  });

describe('isCloneProcessLive.integration', () => {
  given('[case1] a same-host clone whose pid is ALIVE', () => {
    when('[t0] liveness is probed', () => {
      then('it is true (this test process`s own pid is alive)', () => {
        const clone = genSampleClone({
          hostHash: getHomeHash(),
          hostPid: process.pid,
        });
        expect(isCloneProcessLive({ clone })).toEqual(true);
      });
    });
  });

  given('[case2] a same-host clone whose pid has EXITED', () => {
    when('[t0] liveness is probed', () => {
      then('it is false (a pid beyond pid_max is dead)', () => {
        const clone = genSampleClone({
          hostHash: getHomeHash(),
          hostPid: PID_DEAD,
        });
        expect(isCloneProcessLive({ clone })).toEqual(false);
      });
    });
  });

  given('[case3] a clone whose brain never spawned', () => {
    when('[t0] liveness is probed', () => {
      then('it is false, though -1 can be signalled', () => {
        const clone = genSampleClone({ hostHash: getHomeHash(), hostPid: -1 });
        expect(isCloneProcessLive({ clone })).toEqual(false);
      });
    });
  });

  given('[case4] a pid that some later process has now', () => {
    when('[t0] liveness is probed', () => {
      then('it is false, since that one was not there back then', () => {
        const clone = genSampleClone({
          hostHash: getHomeHash(),
          hostPid: process.pid,
          startedAt: asIsoTimeStamp('2026-08-10T00:00:00Z'),
        });
        expect(isCloneProcessLive({ clone })).toEqual(false);
      });
    });
  });

  given('[case5] a clone spawned on ANOTHER host', () => {
    when('[t0] liveness is probed', () => {
      then('it is false — a foreign pid is never trusted as ours', () => {
        // a live pid, but a different host digest → cannot probe → not alive
        const clone = genSampleClone({
          hostHash: 'a-different-host-digest',
          hostPid: process.pid,
        });
        expect(isCloneProcessLive({ clone })).toEqual(false);
      });
    });
  });
});
