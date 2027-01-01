import {
  type IsoTimeStamp,
  toMilliseconds,
  toMillisecondsSinceEpoch,
} from 'iso-time';

import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechBoxBreachKey } from '@src/domain.objects/mech/MechBudgetKey';
import type {
  MechKeeperBox,
  MechKeeperLimitsMet,
} from '@src/domain.objects/mech/MechKeeperBox';
import type { MechKeeperStopRecord } from '@src/domain.objects/mech/MechKeeperStopRecord';
import { asIsoQuantOfCount } from '@src/infra/quant/asIsoQuantOfCount';
import type { IsoQuant } from '@src/infra/quant/IsoQuant';

/**
 * .what = what the kernel and the journal tell of one box, as it is read now
 */
export interface MechKeeperBoxTrace {
  boot: string;
  node: number;

  /** null where this kernel counts none of it */
  ram: { killed: number; met: MechKeeperLimitsMet } | null;

  /** the most bytes it may have; null where it has no such limit */
  ramMost: number | null;
  tasks: {
    /** the most there ever were; null where this kernel has no such figure */
    peak: number | null;

    /** how many it may have, one above its budget; null where it has no such limit */
    most: number | null;
  };

  /** when the journal says that a process of that slice was ended for lack of ram, the oldest first */
  killsAt: IsoTimeStamp[];
}

/**
 * .what = one breach in a box, by the name that it keeps however often it is read
 */
export type MechKeeperBreach = {
  slug: string;
  occurredAt: IsoTimeStamp;
} & (
  | {
      kind: 'strike';

      /** its `limit` is the kernel's own, never the flat file's, which someone may have edited since */
      breach:
        | {
            key: 'iron.ram.size';
            killed: IsoQuant<'TASK'>;
            limit: IsoQuant<'B'>;
          }
        | {
            key: 'proc.depth';
            used: IsoQuant<'TASK'>;
            limit: IsoQuant<'TASK'>;
          };
    }
  | {
      /** a full sum, or a full host: no fault of the keeper's */
      kind: 'spared';
      cause: Extract<MechKeeperStopRecord, { cause: unknown }>['cause'];
    }
);

interface TraceAsked {
  /** what was read of it before; null where naught was, as for a node that is new */
  read: Pick<MechKeeperBox, 'killed' | 'breachAt' | 'met'> | null;
  trace: MechKeeperBoxTrace;
  now: IsoTimeStamp;
}

interface TraceRead {
  breaches: MechKeeperBreach[];

  /** when the last breach of ram began, by now */
  breachAt: IsoTimeStamp | null;

  /** whether this kernel can tell of a breach at all */
  figure: 'there' | 'absent';
}

/**
 * .what = what broke in a box since it was last read, and what is to be known of it by the next read
 * .why = no one of ours is beside a box in the night. so all that a strike rests on is worked out here, from
 *   what outlived it, and a read done twice comes to the same names
 *
 * .note = one leak is one breach, however many processes it cost: what falls within a minute of its first is
 *   part of it (F327)
 * .note = a box of another boot, or another node, is read from zero
 */
export const asMechKeeperBreaches = (input: {
  box: MechKeeperBox;
  trace: MechKeeperBoxTrace;
  now: IsoTimeStamp;
}): {
  breaches: MechKeeperBreach[];
  unkept: MechBoxBreachKey[];
  box: MechKeeperBox;
} => {
  const { box, trace, now } = input;
  const isSame = box.boot === trace.boot && box.node === trace.node;

  // a line from before the last read was read then, whichever node of that slice it was about
  const readAt = toMillisecondsSinceEpoch(box.readAt);
  const killsAt = trace.killsAt.filter(
    (time) => toMillisecondsSinceEpoch(time) > readAt,
  );

  // a breach from before it was filled is on the line for whoever was in it then. no later leak is part of it
  const isOfThisFill =
    box.breachAt !== null &&
    toMillisecondsSinceEpoch(box.breachAt) >
      toMillisecondsSinceEpoch(box.since);
  const asked: TraceAsked = {
    read: isSame
      ? { ...box, breachAt: isOfThisFill ? box.breachAt : null }
      : null,
    trace: { ...trace, killsAt },
    now,
  };
  const ram = MECH_BOX_TRACES['iron.ram.size'](asked);
  const depth = MECH_BOX_TRACES['proc.depth'](asked);
  return {
    breaches: [...ram.breaches, ...depth.breaches],
    unkept: [
      ...(ram.figure === 'absent' ? (['iron.ram.size'] as const) : []),
      ...(depth.figure === 'absent' ? (['proc.depth'] as const) : []),
    ],
    box: {
      ...box,
      boot: trace.boot,
      node: trace.node,
      readAt: now,
      killed: trace.ram?.killed ?? 0,
      met: trace.ram?.met ?? NONE_MET,
      cpuBefore: isSame ? box.cpuBefore : null,

      // a box past its depth ends with this read, so no later leak there is part of an older one by this time.
      // and whoever was at work in it knows by this that it broke
      breachAt:
        depth.breaches.length > 0
          ? now
          : (ram.breachAt ?? (isSame ? box.breachAt : null)),
    },
  };
};

const NONE_MET: MechKeeperLimitsMet = { own: 0, role: 0, repo: 0, below: 0 };

/**
 * .what = the hand that reads what is left of a breach, per key that a box may break
 * .why = a key with none won't compile, so no breach goes unseen
 */
const MECH_BOX_TRACES: Record<
  MechBoxBreachKey,
  (input: TraceAsked) => TraceRead
> = {
  'iron.ram.size': ({ read, trace, now }) => {
    const { ram } = trace;
    const begun = read?.breachAt ?? null;
    if (!ram) return { breaches: [], breachAt: begun, figure: 'absent' };
    const killed = ram.killed - (read?.killed ?? 0);
    const leaks =
      killed > 0
        ? getAllLeaks({ killed, killsAt: trace.killsAt, begun, now })
        : [];
    const [first] = leaks;
    const breachAt = leaks.at(-1)?.occurredAt ?? begun;
    if (!first) return { breaches: [], breachAt, figure: 'there' };
    const asHead = (
      leak: Leak,
    ): { slug: string; occurredAt: IsoTimeStamp } => ({
      // by its line's time, or by the count where the journal has no line of it
      slug: `${asNodeSlug(trace)}.ram.${leak.told === 'by-line' ? leak.occurredAt : ram.killed}`,
      occurredAt: leak.occurredAt,
    });

    // whose limit it was, by whose own count rose
    const isMet = (of: keyof MechKeeperLimitsMet): boolean =>
      ram.met[of] > (read?.met[of] ?? 0);
    if (isMet('own') && trace.ramMost !== null) {
      const limit = asIsoQuantOfCount({ count: trace.ramMost, family: 'B' });

      // where another's was met too, one at least was its own, and no count says which
      const isOfOthers = isMet('role') || isMet('repo') || isMet('below');
      const struck = isOfOthers ? [{ ...first, killed }] : leaks;
      return {
        breaches: struck.flatMap((leak): MechKeeperBreach[] => [
          {
            ...asHead(leak),
            kind: 'strike',
            breach: {
              key: 'iron.ram.size',
              killed: `TASK ${leak.killed}`,
              limit,
            },
          },
        ]),
        breachAt,
        figure: 'there',
      };
    }
    const cause = ((): 'role-spent' | 'repo-spent' | 'host-kill' | null => {
      if (isMet('role')) return 'role-spent';
      if (isMet('repo')) return 'repo-spent';

      // a limit that an engine set inside the box is that engine's to tell of; its own, gone since, no one's
      return isMet('below') || isMet('own') ? null : 'host-kill';
    })();
    return {
      breaches: cause ? [{ ...asHead(first), kind: 'spared', cause }] : [],
      breachAt,
      figure: 'there',
    };
  },
  'proc.depth': ({ read, trace, now }) => {
    const { peak, most } = trace.tasks;
    const breachAt = read?.breachAt ?? null;
    if (most === null) return { breaches: [], breachAt, figure: 'there' };
    if (peak === null) return { breaches: [], breachAt, figure: 'absent' };
    if (peak < most) return { breaches: [], breachAt, figure: 'there' };
    return {
      breaches: [
        {
          slug: `${asNodeSlug(trace)}.depth`,

          // the kernel has no time for it
          occurredAt: now,
          kind: 'strike',
          breach: {
            key: 'proc.depth',
            used: `TASK ${peak}`,
            limit: `TASK ${most - 1}`,
          },
        },
      ],
      breachAt,
      figure: 'there',
    };
  },
};

/** kills that are one: all within a minute of the first */
interface Leak {
  occurredAt: IsoTimeStamp;
  killed: number;
  told: 'by-line' | 'by-count';
}

/**
 * .what = the leaks that so many kills were, by the lines that the journal has of them
 *
 * .note = none where all of them are part of the one that was read before
 */
const getAllLeaks = (input: {
  killed: number;
  killsAt: IsoTimeStamp[];
  begun: IsoTimeStamp | null;
  now: IsoTimeStamp;
}): Leak[] => {
  const { killed, killsAt, begun, now } = input;
  const isPartOf = (time: IsoTimeStamp, first: IsoTimeStamp): boolean =>
    toMillisecondsSinceEpoch(time) - toMillisecondsSinceEpoch(first) <
    toMilliseconds(MECH_BUILTIN_LIMITS.strikes.boxBreachSpan);

  // the journal has none, or none yet: all that one read finds is one
  if (killsAt.length === 0)
    return begun !== null && isPartOf(now, begun)
      ? []
      : [{ occurredAt: now, killed, told: 'by-count' }];

  // a kill has one line at the most, so the newest lines are the ones not read yet
  const lines = killsAt.slice(-killed);
  const leaks = lines
    .filter((time) => begun === null || !isPartOf(time, begun))
    .reduce<Leak[]>((before, time) => {
      const last = before.at(-1);
      return last && isPartOf(time, last.occurredAt)
        ? [...before.slice(0, -1), { ...last, killed: last.killed + 1 }]
        : [...before, { occurredAt: time, killed: 1, told: 'by-line' }];
    }, []);

  // one line may tell of two, so what no line has goes on the last
  const last = leaks.at(-1);
  return last
    ? [
        ...leaks.slice(0, -1),
        { ...last, killed: last.killed + killed - lines.length },
      ]
    : [];
};

/** as a report names a node: eight letters of the boot, and the kernel's number for it */
const asNodeSlug = (trace: { boot: string; node: number }): string =>
  `${trace.boot.slice(0, 8)}.${trace.node}`;
