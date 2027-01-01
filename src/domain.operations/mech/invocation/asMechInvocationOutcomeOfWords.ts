import { MECH_BUDGET_KEYS_LISTED } from '@src/domain.objects/mech/MechBudgetKey';
import type { MechInvocationOutcome } from '@src/domain.objects/mech/MechInvocationOutcome';

/**
 * .what = why a gate could begin naught of an invocation, by its own word; `silent` where it said none
 */
export type MechGateUnable =
  | (typeof UNABLE)[number]
  /** it never came up, or it is of another version, whose word this one doesn't know */
  | 'silent';

const UNABLE = ['flags', 'no-node', 'no-runtime-dir', 'no-start'] as const;
const REFUSED = [
  'quarantined',
  'skill-full',
  'role-full',
  'repo-full',
  'keeper-in-fence',
] as const;
const CUT = ['box-kill', 'interrupted'] as const;
const SPENT = ['role-spent', 'repo-spent'] as const;
const SPENT_BY = ['self', 'peers'] as const;

/**
 * .what = the words of a gate, and its exit → how the invocation ended; or why there was none, so its caller
 *   runs the skill as on a box with no gate
 * .why = a skill may exit 2 or 201 by itself, so an exit code can't say it. a word can
 *
 * .note = one that was refused is refused, by whatever cause: a word of a newer gate never has the skill run
 *   after all
 * .note = past `began`, a word it doesn't know, or none, is `lost`, and never `ended`: no one may run that
 *   skill twice, or take it for done
 * .note = `loss` is on record alone, since the gate tells it to no caller
 */
export const asMechInvocationOutcomeOfWords = (input: {
  verdicts: string[];
  exit: number | null;
}): { outcome: MechInvocationOutcome } | { unable: MechGateUnable } => {
  const { verdicts, exit } = input;
  const began = verdicts.includes('began');
  const [how, cause = '', by = ''] = verdicts.at(-1)?.split(' ') ?? [];
  const watch = 'watched' as const;

  // naught of it began
  if (!began) {
    if (how === 'refused')
      return {
        outcome: { watch, how, cause: oneOf(REFUSED, cause) ?? 'unknown' },
      };
    const unable = how === 'unable' ? oneOf(UNABLE, cause) : null;
    return { unable: unable ?? 'silent' };
  }

  // it is over, or its gate is gone
  if (how === 'ended' && exit !== null)
    return { outcome: { watch, how, exit, loss: null } };
  if (how === 'timedout') return { outcome: { watch, how } };
  if (how === 'cancelled') {
    const spent = oneOf(SPENT, cause);
    if (spent)
      return {
        outcome: {
          watch,
          how,
          cause: spent,
          spentBy: oneOf(SPENT_BY, by) ?? 'peers',
        },
      };
    const known = oneOf(CUT, cause) ?? oneOf(MECH_BUDGET_KEYS_LISTED, cause);
    if (known) return { outcome: { watch, how, cause: known } };
  }
  return { outcome: { watch, how: 'lost' } };
};

const oneOf = <T extends string>(all: readonly T[], word: string): T | null =>
  all.find((one) => one === word) ?? null;
