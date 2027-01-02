import { now, toMilliseconds, toMillisecondsSinceEpoch } from 'iso-time';

import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';
import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';
import { getHomeHash } from '@src/infra/host/getHomeHash';
import { getProcessAgeMsOrNull } from '@src/infra/host/getProcessAgeMsOrNull';

/**
 * .what = how much younger than its clone's record a process may be, and still be that clone's
 * .why = the record's time is by the wall clock, which someone may set. a live clone read as dead would lose
 *   its crons, and a dead one read as live only keeps them for a while, so the doubt goes to `live`
 */
const YOUNGER_MOST = 'PT1H';

/**
 * .what = is a socketless clone's brain-cli process still alive ON THIS HOST?
 * .why =
 *   - a DEAF clone has no socket, so its liveness cannot be read the way a socket
 *     clone's is (a connect probe). instead we ask the os whether the recorded
 *     `hostPid` still names a live process. this is the fact that flips a
 *     socketless clone DEAF (active) → DEAD (finished) — the wisher's transition
 *     (2026-08-13: "mute clones should be marked dead once they're done")
 *   - a clone spawned on ANOTHER host cannot be probed from here — its pid belongs
 *     to a different machine's process table — so a cross-host clone reads NOT
 *     alive (→ DEAD conservatively), never a foreign pid trusted as ours
 *
 * .note = `process.kill(pid, 0)` sends no signal; it only asks "does this pid
 *   exist and may i signal it?". it throws ESRCH when the pid is gone (dead), and
 *   EPERM when the pid exists but is owned by another user (alive, just not ours)
 * .note = a pid of zero or less names a whole group of processes, and `-1` names all.
 *   a brain that never spawned is recorded so, and is dead
 * .note = the os uses a pid again once its process ended, and all of them after a
 *   reboot. so a process much younger than the record is some other one
 */
export const isCloneProcessLive = (input: { clone: CloneOndisk }): boolean => {
  const { hostHash, hostPid, hostPidStartedAt } = input.clone;

  // a clone on another host is not ours to probe — read NOT alive (→ DEAD)
  if (hostHash !== getHomeHash()) return false;
  if (hostPid <= 0) return false;

  // ask the os whether the recorded pid still names a live process
  try {
    process.kill(hostPid, 0);
  } catch (error) {
    // ESRCH = no such process (dead); EPERM = exists but not ours (alive)
    if (asErrnoCode({ error }) !== 'EPERM') return false;
  }

  // and whether that process was there when the record was made
  const ageMs = getProcessAgeMsOrNull({ pid: hostPid });
  if (ageMs === null) return true;
  const ageOfRecordMs =
    toMillisecondsSinceEpoch(now()) -
    toMillisecondsSinceEpoch(hostPidStartedAt);
  return ageMs + toMilliseconds(YOUNGER_MOST) > ageOfRecordMs;
};
