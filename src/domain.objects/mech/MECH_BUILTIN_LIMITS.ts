import type { IsoDuration } from 'iso-time';

import type { IsoQuant } from '@src/infra/quant/IsoQuant';

/**
 * .what = the limits that ship with rhachet, by what each is of
 * .why = authors set budgets; these no one can change (F338)
 *
 * .note = a figure that the gate has a use for is in its `limits.rs` too. a test asks the gate for its
 *   own, and compares
 * .note = why each is as it is stands in contract 18 of the blueprint
 */
export const MECH_BUILTIN_LIMITS = {
  strikes: {
    /** how many within the window quarantine a skill on a trigg */
    strikes: 3,

    /** between the first of them and the last, never back from now */
    strikeWindow: 'PT1H',

    /** or as many ticks of a cron, where those take longer */
    strikeWindowTicks: 3,

    /** kills in a keeper's box less than this after a breach's first one are that breach */
    boxBreachSpan: 'PT1M',
  },
  quarantine: {
    /** how long a reminder is quiet, where no one says for how long */
    snoozeSpan: 'PT15M',
    snoozeMax: 'PT30M',
    refusedCountSize: 'MiB 1',
  },
  crons: {
    cronSpread: 'PT30S',
  },
  socks: {
    sockTries: 3,
    sockRate: 'EVENT/min 120',
    sockEventSize: 'KiB 256',
    sockLedgerSize: 'MiB 10',
    sockLedgerAge: 'P30D',
    sockConnections: 32,
    sockReplyWait: 'PT10S',
    sockRoomSend: 'PT1S',

    /** how long an event may wait before a stop tells of it */
    sockWaitTold: 'PT10M',
  },
  hooks: {
    /** the least an event's hooks have, together */
    hookFloor: 'PT60S',

    /** what claude is told an event may take, and how much more, so that the dispatcher ends first */
    hookWire: 'PT10M',
    hookWireMargin: 'PT5S',
    hookWordsWait: 'PT1S',
    hookAidWait: 'PT3S',

    /** how long a notice waits on systemd, so that the rest of them are told within `hookAidWait` */
    hookUnitWait: 'PT1.5S',

    /** how long a hook waits in line for a place */
    hookRoomWait: 'PT2S',
  },
  ledger: {
    mechLedgerSize: 'GiB 1',
    mechLedgerPartSize: 'MiB 128',

    /** a line that takes the day's file past a multiple of this asks for a look at how much there is */
    ledgerCheckEvery: 'MiB 16',
    recordSize: 'B 4096',
    followEvery: 'PT0.25S',
  },
  gate: {
    stderrKept: 'MiB 1',
    pathSegmentSize: 'B 200',

    /** how long an invocation has to clean up after a ctrl-c */
    signalWait: 'PT5S',

    /** how long a gate waits for its settler */
    settleWall: 'PT10S',
    settleTries: 3,

    /** how soon a gate looks for work that a tool of the box moved elsewhere; twice as long each time, up to the longest */
    awayLookFirst: 'PT0.25S',
    awayLookMost: 'PT2S',
  },
  box: {
    lockWait: 'PT5S',

    /** how long any one call to systemd may take */
    unitWait: 'PT10S',

    /** how long a start waits on a slice, and how soon another start asks one that was stuck again */
    sliceWait: 'PT5S',
    sliceRetryEvery: 'PT1M',
    engineWait: 'PT5S',
  },
} as const satisfies Record<
  string,
  Record<string, number | IsoDuration | IsoQuant>
>;
