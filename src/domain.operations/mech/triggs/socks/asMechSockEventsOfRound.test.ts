import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import {
  type MechSockEventAtTrigg,
  MechSockEventRecord,
} from '@src/domain.objects/mech/MechSockEventRecord';

import { asMechSockEventsOfRound } from './asMechSockEventsOfRound';

const genEvent = (of: {
  exid: string;
  minute: number;
  status?: MechSockEventAtTrigg['status'];
  cause?: MechSockEventAtTrigg['cause'];
  trigg8?: string;
  isDropped?: true;
}): MechSockEventRecord => {
  const observedAt = asIsoTimeStamp(
    new Date(Date.UTC(2026, 4, 4, 7, of.minute)),
  );
  return new MechSockEventRecord({
    trigg: 'sock://github.events',
    clone: null,
    exid: of.exid,
    kind: null,
    line: '{}',
    occurredAt: null,
    observedAt,
    triggs: {
      [of.trigg8 ?? 'aaaa1111']: {
        status: of.status ?? 'kept',
        tries: 0,
        cause: of.cause ?? null,
        invocation: null,
      },
    },
    dropped: of.isDropped
      ? { occurredAt: observedAt, by: { actor: null, clone: null } }
      : null,
  });
};

const EVENTS = [
  genEvent({ exid: 'new', minute: 50 }),
  genEvent({ exid: 'full', minute: 40, cause: 'role-full' }),
  genEvent({ exid: 'alive', minute: 30, cause: 'last-invocation-alive' }),
  genEvent({ exid: 'badly', minute: 20, cause: 'exit 1' }),
  genEvent({ exid: 'served', minute: 10, status: 'served' }),
  genEvent({ exid: 'failed', minute: 9, status: 'failed', cause: 'exit 1' }),
  genEvent({ exid: 'dropped', minute: 8, isDropped: true }),
  genEvent({ exid: 'of a peer', minute: 7, trigg8: 'bbbb2222' }),
];

const TEST_CASES = [
  {
    description: 'a new event has all that are owed, the oldest first',
    given: { word: 'event', had: [] },
    expect: ['badly', 'alive', 'full', 'new'],
  },
  {
    description: 'an ask has the same',
    given: { word: 'ask', had: [] },
    expect: ['badly', 'alive', 'full', 'new'],
  },
  {
    description: 'a place that frees has those alone that waited for one',
    given: { word: 'room', had: [] },
    expect: ['alive', 'full'],
  },
  {
    description: 'one that this wake had is not had again',
    given: { word: 'event', had: ['badly', 'full'] },
    expect: ['alive', 'new'],
  },
] as const;

describe('asMechSockEventsOfRound', () => {
  given('[case1] an event of each status and cause', () => {
    TEST_CASES.forEach((thisCase, at) =>
      when(`[t${at}] the word is ${thisCase.given.word}`, () => {
        then(thisCase.description, () => {
          const picked = asMechSockEventsOfRound({
            events: EVENTS,
            trigg8: 'aaaa1111',
            word: thisCase.given.word,
            had: new Set(thisCase.given.had),
          });
          expect(picked.flatMap(({ exid }) => [exid])).toEqual(thisCase.expect);
        });
      }),
    );
  });
});
