import type { MechBudgetKey } from './MechBudgetKey';

/**
 * .what = no place for one more invocation, and whose places are full
 */
export type MechFullCause = 'skill-full' | 'role-full' | 'repo-full';

/**
 * .what = why an invocation was refused, whatever its trigg
 *
 * .note = `unknown`: its gate said a cause that this rhachet has no word for, as one of a newer version would
 */
export type MechInvocationRefusedCause =
  | MechFullCause
  | 'quarantined'
  | 'keeper-in-fence'
  | 'unknown';

/**
 * .what = which sum ran out under an invocation
 * .why = never the word of an invocation that found no place: that one is full, and naught of it began
 */
export type MechSumSpentCause = 'role-spent' | 'repo-spent';

/**
 * .what = what ended an invocation that broke no key of its own
 *
 * .note = `box-kill` is a breach in its keeper's box. `interrupted` is a person, or whoever started
 *   it: a ctrl-c, an invoker that is gone or cancelled, a box shut with no breach in it
 */
export type MechInvocationCutCause =
  | MechSumSpentCause
  | 'box-kill'
  | 'interrupted';

/**
 * .what = what ended a process, with no act of ours in it
 *
 * .note = `host-kill` is the kernel, at no limit of ours
 */
export type MechLossCause = 'host-kill';

/**
 * .what = how one invocation ended, one that never began among them
 * .why = a skill may exit 2 or 201 by itself, so an exit code can't say it
 */
export type MechInvocationOutcome = {
  watch: 'watched' | 'unwatched';
} & (
  | {
      how: 'ended';

      /** the skill's own code, or 128 + n where a signal ended it */
      exit: number;

      /** what ended a process of it on the way, with no act of ours in it; null where none was */
      loss: MechLossCause | null;
    }
  | {
      how: 'cancelled';

      /** the key it broke, or what ended it where it broke none of its own */
      cause: MechBudgetKey | Exclude<MechInvocationCutCause, MechSumSpentCause>;
    }
  | {
      how: 'cancelled';
      cause: MechSumSpentCause;

      /** who used that sum up: this invocation, where it had more than half of what it allows; else its peers */
      spentBy: 'self' | 'peers';
    }
  | { how: 'refused'; cause: MechInvocationRefusedCause }
  | { how: 'timedout' }
  | { how: 'lost' }
);
