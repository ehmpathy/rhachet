import type { IsoDuration, IsoTimeStamp } from 'iso-time';

import type { IsoQuant, IsoQuantFamily } from '@src/infra/quant/IsoQuant';

import type { MechBudgetKey, MechFigureOf, MechRateKey } from './MechBudgetKey';
import type { MechInvocationOutcome } from './MechInvocationOutcome';
import type { MechLimit } from './MechLimit';

/**
 * .what = what each kind of record has, so a reader picks by span and by worktree before it knows the kind
 */
export interface MechLedgerRecordHead {
  /** when it was so: for an invocation, as it ended. where no one can say, it is `observedAt` */
  occurredAt: IsoTimeStamp;

  /** when rhachet learned of it: where it has figures, the moment they were read */
  observedAt: IsoTimeStamp;

  /** the worktree it was in; its `<tree8>`, where that path is too long for a record */
  tree: string;
}

/**
 * .what = one time a skill was invoked, begun or not, and how that ended
 * .why = a budget is set by what was used, so each invocation leaves its figures
 *
 * .note = the gate alone composes one. a settler adds its `strike`, and its own cost
 */
export interface MechInvocationRecord extends MechLedgerRecordHead {
  kind: 'invocation';

  /** its name, unique on this box and across its reboots; a refused one has it too */
  slug: string;
  invoked: MechInvoked;
  invoker: MechInvoker;
  outcome: MechInvocationOutcome;

  /**
   * .what = the strike it left, or null
   * .why = the outcome can't tell: a leftover strikes an invocation that ended well, a full width
   *   strikes a call that was refused, and an invocation of many events that broke a key strikes no one
   */
  strike: MechBreachOfInvocation | MechBreachOfOrphan | null;

  /** how long it stood in line for a place, before it began or was refused; null where no gate was asked */
  waited: IsoDuration | null;

  /** null where it never began */
  report: MechInvocationReport | null;

  /** null where no gate and no settler worked on it */
  overhead: MechOverhead | null;
}

/**
 * .what = the skill that was invoked, and on what, one shape per kind of trigg
 *
 * .note = a direct call has no `invoke`: what a person typed may have a secret in it
 */
export type MechInvoked =
  | MechInvokedByCall
  | MechInvokedByHook
  | MechInvokedByWake;

export interface MechInvokedByCall {
  skill: string;
  trigg: 'call';
}

export interface MechInvokedByHook {
  skill: string;
  trigg: `hook://${string}`;

  /** the call, as its trigg has it */
  invoke: string;
}

export interface MechInvokedByWake<
  TKind extends 'cron' | 'sock' = 'cron' | 'sock',
> {
  skill: string;
  trigg: `${TKind}://${string}`;
  invoke: string;

  /** `<trigg8>`, which trigg it was for */
  trigg8: string;
}

/**
 * .what = who invoked it, or did it
 *
 * .note = both null where a human did, or nobody was enrolled
 */
export interface MechInvoker {
  actor: string | null;
  clone: string | null;
}

/**
 * .what = a key that one invocation broke: one member per key, so a cpu key with a figure of ram won't compile
 */
export type MechBreachOfInvocation = {
  [K in MechBudgetKey]: {
    kind: 'invocation';
    key: K;

    /** as it was read at the breach; the report has the same key as the invocation ended, a little later */
    used: MechFigureOf<K>;
    limit: MechLimit<K>;
  };
}[MechBudgetKey];

/**
 * .what = an invocation left a process, and its skill is no keeper
 *
 * .note = no key and no limit: it breaks a rule, never a budget. what was left is in `cleanup.left`
 */
export interface MechBreachOfOrphan {
  kind: 'orphan';
}

/**
 * .what = a figure that rises and falls: what is in use now, and the most there ever was at once
 *
 * .note = `max` is what was used, never a limit: a limit is in a budget
 */
export interface MechLevel<TFamily extends IsoQuantFamily> {
  now: IsoQuant<TFamily> | null;
  max: IsoQuant<TFamily> | null;
}

export interface MechRamLevel extends MechLevel<'B'> {
  /** the part that is file cache, which the kernel gives back before it ends anyone */
  cache: IsoQuant<'B'> | null;
}

/**
 * .what = what one invocation used, what slowed it, what was cleaned up after it, and how full all around it was
 *
 * .note = each figure is where its key is in a budget: `iron.ram.size` is judged by `used.iron.ram.size`.
 *   null where this kernel has no such figure, and for a `max` that isn't its own alone: a tool of the box may move
 *   its processes to where others were before
 */
export interface MechInvocationReport {
  used: {
    time: {
      wall: IsoDuration | null;
      cpu: IsoDuration | null;
    };
    iron: {
      ram: {
        /** no `now`: it is over. its `cache` is as it ended */
        size: Omit<MechRamLevel, 'now'>;
      };

      /** null for an invocation with no disk key of its own, or inside an invoker's fence */
      disk: MechDiskUse | null;
    };
    proc: {
      /** itself and its peers, as it began */
      width: IsoQuant<'TASK'> | null;
      depth: Omit<MechLevel<'TASK'>, 'now'>;
    };
  };
  slowed: {
    /** by its own rates: how long it was spread, per key */
    byBudget: Partial<Record<MechRateKey, IsoDuration>>;

    /**
     * by a busy box: how long it wanted a cpu and had none.
     * with a rate of cpu, the least that it was: the kernel counts both waits as one
     */
    byBox: IsoDuration | null;
  };
  cleanup: {
    /** the program and the first word after it, of each process left */
    left: string[];

    /** null where the watch ended naught */
    freed: MechFreed | null;
  };

  /** each key this box could not keep */
  unkept: MechBudgetKey[];
  around: {
    load1: number | null;

    /** the two sums it ran in, each as its own node had it; null where no node of ours had it */
    sums: {
      /** the worktree whose sums they are, by its eight hex */
      tree8: string;
      role: MechSumUse;
      repo: MechSumUse;
    } | null;

    /** the keeper's box it ran in, as this invocation ended; null for an invocation in no box */
    box: MechBoxUse | null;

    /** the two disk sums over its own dir; null where `used.iron.disk` is */
    disk: {
      role: MechDiskUse;
      repo: MechDiskUse;
    } | null;
  };
}

/**
 * .what = what the watch itself used for one record, its settler among it
 */
export interface MechOverhead {
  time: { cpu: IsoDuration };
  iron: { ram: { size: { max: IsoQuant<'B'> } } };
}

/**
 * .what = what was still in use at the moment the watch ended it
 */
export interface MechFreed {
  iron: { ram: { size: IsoQuant<'B'> | null } };
  proc: { depth: IsoQuant<'TASK'> | null };
}

/**
 * .what = how full one sum was as an invocation ended, by the kernel's own count
 */
export interface MechSumUse {
  /** `<repo>.<role>`, whose sum it is; `*` for the repo's */
  of: string;

  /** which node had it: `<8 of the boot id>.<that node's number in the kernel>` */
  node: string | null;
  iron: {
    cpu: {
      /** over this invocation's wall */
      rate: IsoQuant<'CORE'> | null;
    };
    ram: {
      /** its `max` is since that node was made */
      size: MechLevel<'B'>;
    };
  };
  proc: { width: IsoQuant<'TASK'> | null };
}

/**
 * .what = how full a keeper's box was at one moment, by the kernel's own count
 *
 * .note = each `max`, and each span, is since that node was made
 */
export interface MechBoxUse {
  node: string;
  time: { cpu: IsoDuration | null };
  iron: { ram: { size: MechRamLevel } };
  proc: { depth: MechLevel<'TASK'> };
  slowed: {
    byBudget: Partial<
      Record<Extract<MechRateKey, 'iron.cpu.rate'>, IsoDuration>
    >;
  };
}

/**
 * .what = what one disk count said as an invocation ended: of the skill's own dir, or of a sum of dirs
 */
export interface MechDiskUse {
  size: IsoQuant<'B'> | null;

  /** over this invocation's wall */
  rate: IsoQuant<'B/s'> | null;
}
