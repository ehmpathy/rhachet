import { asIsoTimeStamp } from 'iso-time';

import { genSampleMechOverhead } from '@src/.test/assets/genSampleMechOverhead';
import { genSampleMechRecord } from '@src/.test/assets/genSampleMechRecord';
import type { MechLedgerRecord } from '@src/domain.objects/mech/MechLedgerRecord';

import { asMechLedgerLine } from './asMechLedgerLine';
import { asMechRecordCauses } from './asMechRecordCauses';
import { isMechRecordWordsKept } from './isMechRecordWordsKept';

const SKILL = 'skill://repo=surfschool/role=surfer/skill=wax.board';
const at = asIsoTimeStamp('2026-12-29T14:02:00.000Z');
const head = { occurredAt: at, observedAt: at, tree: '/a/tree' };
const OVERHEAD = genSampleMechOverhead({ cpu: 'PT0.05S', ram: 'MiB 40' });

const TEST_CASES: {
  description: string;
  given: MechLedgerRecord;
  expect: { line: string; causes: string[] };
}[] = [
  {
    description: 'one that ended well says what it used, and naught of how',
    given: genSampleMechRecord({ at: '14:02' }),
    expect: {
      line: `2026-12-29T14:02:00Z · ${SKILL} · call · cpu 0.5s · wall 2s · ram MiB 40 · depth TASK 3`,
      causes: ['ended', 'watched', 'exit 0'],
    },
  },
  {
    description: 'an exit of its own, and a kill by the host',
    given: genSampleMechRecord({
      at: '14:02',
      outcome: {
        watch: 'watched',
        how: 'ended',
        exit: 137,
        loss: 'host-kill',
      },
    }),
    expect: {
      line: `2026-12-29T14:02:00Z · ${SKILL} · call · exit 137 · host-kill · cpu 0.5s · wall 2s · ram MiB 40 · depth TASK 3`,
      causes: ['ended', 'watched', 'exit 137', 'host-kill'],
    },
  },
  {
    description: 'one past its budget, with its strike',
    given: genSampleMechRecord({
      at: '14:02',
      outcome: { watch: 'watched', how: 'cancelled', cause: 'time.cpu' },
      strike: {
        kind: 'invocation',
        key: 'time.cpu',
        used: 'PT1.18S',
        limit: { value: 'PT1S', from: 'skill' },
      },
    }),
    expect: {
      line: `2026-12-29T14:02:00Z · ${SKILL} · call · cancelled, time.cpu · struck, on time.cpu · cpu 0.5s · wall 2s · ram MiB 40 · depth TASK 3`,
      causes: ['cancelled', 'watched', 'time.cpu', 'struck', 'time.cpu'],
    },
  },
  {
    description: 'one that left a process alive',
    given: genSampleMechRecord({
      at: '14:02',
      left: ['sleep 60', 'node server.js'],
      strike: { kind: 'orphan' },
    }),
    expect: {
      line: `2026-12-29T14:02:00Z · ${SKILL} · call · struck, since it left sleep 60, node server.js alive · cpu 0.5s · wall 2s · ram MiB 40 · depth TASK 3`,
      causes: ['ended', 'watched', 'exit 0', 'struck', 'orphan'],
    },
  },
  {
    description: 'one that was refused has no figure, and none is asked for',
    given: genSampleMechRecord({
      at: '14:02',
      outcome: { watch: 'watched', how: 'refused', cause: 'quarantined' },
    }),
    expect: {
      line: `2026-12-29T14:02:00Z · ${SKILL} · call · refused, quarantined`,
      causes: ['refused', 'watched', 'quarantined'],
    },
  },
  {
    description: 'one that no gate could measure says so',
    given: {
      ...genSampleMechRecord({
        at: '14:02',
        outcome: { watch: 'unwatched', how: 'lost' },
      }),
      report: null,
    },
    expect: {
      line: `2026-12-29T14:02:00Z · ${SKILL} · call · lost · no figure of its cost`,
      causes: ['lost', 'unwatched'],
    },
  },
  {
    description: 'a keeper whose box broke a key',
    given: {
      ...head,
      kind: 'keeper-stop',
      slug: 'one',
      invoked: { skill: SKILL, trigg: 'call' },
      box: null,
      freed: null,
      overhead: OVERHEAD,
      strike: {
        kind: 'box',
        key: 'iron.ram.size',
        killed: 'TASK 1',
        limit: { value: 'GiB 2', from: 'skill' },
      },
    },
    expect: {
      line: `2026-12-29T14:02:00Z · ${SKILL} · call · what it kept up was struck, on iron.ram.size`,
      causes: ['struck', 'iron.ram.size'],
    },
  },
  {
    description: 'a keeper that a full host ended',
    given: {
      ...head,
      kind: 'keeper-stop',
      slug: 'one',
      invoked: { skill: SKILL, trigg: 'call' },
      box: null,
      freed: null,
      overhead: OVERHEAD,
      cause: 'host-kill',
    },
    expect: {
      line: `2026-12-29T14:02:00Z · ${SKILL} · call · what it kept up was ended, by host-kill`,
      causes: ['host-kill'],
    },
  },
  {
    description: 'ticks that ran naught',
    given: {
      ...head,
      kind: 'ticks-missed',
      invoked: {
        skill: SKILL,
        trigg: 'cron://PT1H',
        invoke: 'rhx wax.board',
        trigg8: '5c1f09aa',
      },
      missed: 2,
      cause: 'no-wake',
    },
    expect: {
      line: `2026-12-29T14:02:00Z · ${SKILL} · cron://PT1H · 2 ticks missed, by no-wake`,
      causes: ['no-wake'],
    },
  },
  {
    description: 'a quarantine that its strikes set, in a person’s call',
    given: {
      ...head,
      kind: 'quarantine',
      act: 'struck',
      order: { tree: '/a/tree', skill: SKILL, trigg: 'call', clone: null },
      by: { actor: null, clone: null },
    },
    expect: {
      line: `2026-12-29T14:02:00Z · ${SKILL} · call · quarantine set, by its strikes`,
      causes: ['struck'],
    },
  },
  {
    description: 'an event that got as far as no trigg',
    given: {
      ...head,
      kind: 'event-refused',
      trigg: 'sock://github.events',
      invoked: null,
      cause: 'too-large',
    },
    expect: {
      line: '2026-12-29T14:02:00Z · sock://github.events · an event was refused, by too-large',
      causes: ['too-large'],
    },
  },
];

describe('asMechLedgerLine', () => {
  for (const { description, given, expect: expected } of TEST_CASES)
    test(description, () => {
      expect(asMechLedgerLine({ record: given })).toEqual(expected.line);
    });

  test('a quarantine of every skill on one trigg, by a person', () => {
    expect(
      asMechLedgerLine({
        record: {
          ...head,
          kind: 'quarantine',
          act: 'set',
          order: {
            tree: '/a/tree',
            skill: null,
            trigg: 'hook://brain.onStop',
            clone: null,
          },
          by: { actor: null, clone: null },
        },
      }),
    ).toMatch(
      /Z · every skill · hook:\/\/brain\.onStop · quarantine set, by .+$/,
    );
  });

  test('a tick ends with its own name, since its words are in the journal', () => {
    const tick = genSampleMechRecord({
      at: '14:02',
      invoked: {
        skill: SKILL,
        trigg: 'cron://PT1H',
        invoke: 'rhx wax.board',
        trigg8: '5c1f09aa',
      },
    });
    expect(isMechRecordWordsKept({ record: tick })).toEqual(true);
    expect(asMechLedgerLine({ record: tick })).toMatch(
      / · invocation 0a1b2c3d-1402-1$/,
    );
    expect(
      isMechRecordWordsKept({ record: genSampleMechRecord({ at: '14:02' }) }),
    ).toBe(false);
  });
});

describe('asMechRecordCauses', () => {
  for (const { description, given, expect: expected } of TEST_CASES)
    test(description, () => {
      expect(asMechRecordCauses({ record: given })).toEqual(expected.causes);
    });
});
