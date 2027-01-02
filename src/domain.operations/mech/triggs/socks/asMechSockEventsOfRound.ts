import { toMillisecondsSinceEpoch } from 'iso-time';

import type { MechSockEventRecord } from '@src/domain.objects/mech/MechSockEventRecord';
import type { MechSockWord } from '@src/domain.objects/mech/MechSockWakeSent';

import { isMechSockCauseRoom } from './isMechSockCauseRoom';

/**
 * .what = which events of a recipient a round may run at one trigg, the oldest first
 *
 * .note = `room` is for those that wait for a place, or for an invocation to be over. an event left by a bad try
 *   is not among them, so a place that frees spends no try
 */
export const asMechSockEventsOfRound = (input: {
  events: MechSockEventRecord[];
  trigg8: string;
  word: MechSockWord;

  /** by exid: those that an invocation of this wake had, since the last `ask` */
  had: ReadonlySet<string>;
}): MechSockEventRecord[] => {
  const { events, trigg8, word, had } = input;
  return events
    .filter((event) => {
      const at = event.triggs[trigg8];
      if (event.dropped || at?.status !== 'kept' || had.has(event.exid))
        return false;
      return (
        word !== 'room' ||
        at.cause === 'last-invocation-alive' ||
        isMechSockCauseRoom(at)
      );
    })
    .sort(
      (a, b) =>
        toMillisecondsSinceEpoch(a.observedAt) -
        toMillisecondsSinceEpoch(b.observedAt),
    );
};
