import type {
  MechSockEventAtTrigg,
  MechSockEventRecord,
} from '@src/domain.objects/mech/MechSockEventRecord';

import type { MechSockEventSeen } from './getAllMechSockEventsSeen';

/**
 * .what = what became of one event at one trigg, by field; or that no such event is here
 */
export type MechSockEventData =
  | (Pick<
      MechSockEventRecord,
      'exid' | 'kind' | 'clone' | 'occurredAt' | 'observedAt' | 'dropped'
    > &
      MechSockEventAtTrigg &
      Pick<MechSockEventSeen['triggs'][number], 'trigg8' | 'skill'>)
  | { exid: string; status: 'absent' };

/**
 * .what = the events of a sock → one flat record per event and trigg, as `--output json` prints them
 * .why = a program reads these keys, and they are promised (`[g007]`). so what is on disk may change, and they not
 *
 * .note = an exid that was asked for and isn't here is `absent`, never an empty list
 */
export const asMechSockEventsData = (input: {
  events: MechSockEventSeen[];

  /** the one that was asked for; null where none was */
  exid: string | null;
}): MechSockEventData[] => {
  const { events, exid } = input;
  if (exid !== null && events.length === 0) return [{ exid, status: 'absent' }];
  return events.flatMap(({ event, triggs }) =>
    triggs.flatMap(({ trigg8, skill, at }) => [
      {
        exid: event.exid,
        kind: event.kind,
        clone: event.clone,
        skill,
        trigg8,
        status: at.status,
        cause: at.cause,
        tries: at.tries,
        occurredAt: event.occurredAt,
        observedAt: event.observedAt,
        invocation: at.invocation,
        dropped: event.dropped,
      },
    ]),
  );
};
