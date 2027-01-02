import { given, then, when } from 'test-fns';

import { genSampleMechSockEvent } from '@src/.test/assets/genSampleMechSockEvent';

import { asMechSockEventsData } from './asMechSockEventsData';

const SKILL = 'skill://repo=.this/role=any/skill=say.hello';

describe('asMechSockEventsData', () => {
  given('[case1] an event that one trigg served and a peer gave up on', () => {
    const event = genSampleMechSockEvent({
      ...{ exid: 'gh:1', trigg8: 'aaaaaaaa', status: 'served' },
      of: { kind: 'review' },
    });
    const events = [
      {
        event,
        triggs: [
          {
            ...{ trigg8: 'aaaaaaaa', skill: SKILL, last: null },
            at: {
              ...{ status: 'served' as const, tries: 1 },
              ...{ cause: null, invocation: 'a-1-1' },
            },
          },
          {
            ...{ trigg8: 'bbbbbbbb', skill: null, last: null },
            at: {
              ...{ status: 'failed' as const, tries: 3 },
              ...{ cause: 'exit 1' as const, invocation: 'b-1-1' },
            },
          },
        ],
      },
    ];

    when('[t0] a program reads it', () => {
      then('each trigg has a flat record with every key promised', () => {
        const all = {
          ...{ exid: 'gh:1', kind: 'review', clone: null, dropped: null },
          occurredAt: event.occurredAt,
          observedAt: event.observedAt,
        };
        expect(asMechSockEventsData({ events, exid: null })).toEqual([
          {
            ...{ ...all, trigg8: 'aaaaaaaa', skill: SKILL },
            ...{ status: 'served', cause: null, tries: 1 },
            invocation: 'a-1-1',
          },
          {
            ...{ ...all, trigg8: 'bbbbbbbb', skill: null },
            ...{ status: 'failed', cause: 'exit 1', tries: 3 },
            invocation: 'b-1-1',
          },
        ]);
      });
    });
  });

  given('[case2] a sock that has no event', () => {
    when('[t0] one is asked for by its exid, or none is', () => {
      then('that one is absent, and else the list is empty', () => {
        expect(asMechSockEventsData({ events: [], exid: 'gh:none' })).toEqual([
          { exid: 'gh:none', status: 'absent' },
        ]);
        expect(asMechSockEventsData({ events: [], exid: null })).toEqual([]);
      });
    });
  });
});
