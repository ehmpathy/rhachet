import {
  MECH_BUDGET_KEYS_LISTED,
  type MechBudgetFrom,
  type MechBudgetKey,
} from '@src/domain.objects/mech/MechBudgetKey';
import type {
  MechBreachOfInvocation,
  MechBreachOfOrphan,
} from '@src/domain.objects/mech/MechInvocationRecord';
import { asIsoQuantOfCount } from '@src/infra/quant/asIsoQuantOfCount';
import { asIsoDurationOfMs } from '@src/infra/time/asIsoDurationOfMs';

import type { MechInvocationOfFile } from './asMechInvocationOfFile';

/**
 * .what = what an invocation did wrong, by its file: the key it broke, with each other that broke in the
 *   same moment; or a process it left; or naught
 * .why = a strike and a message are each about this, so it is judged once
 *
 * .note = a skill at its full width is a breach on a call alone: a hook, a tick, and an event wait for room,
 *   and did naught wrong (F157)
 * .note = a sum that ran out, a ctrl-c, a hook's own timeout: none of them is a breach of its own
 */
export const asMechBreachOfInvocation = (input: {
  told: MechInvocationOfFile;
}):
  | { breach: MechBreachOfInvocation; also: MechBreachOfInvocation[] }
  | { breach: MechBreachOfOrphan; also: [] }
  | null => {
  const { told } = input;
  if (told.reach === 'unreached' || !told.verdict) return null;
  const { how, cause } = told.verdict;
  if (how === 'ended')
    return told.left.length > 0
      ? { breach: { kind: 'orphan' }, also: [] }
      : null;
  const key =
    how === 'refused' && cause === 'skill-full' && told.trigg === 'call'
      ? 'proc.width'
      : how === 'cancelled'
        ? MECH_BUDGET_KEYS_LISTED.find((one) => one === cause)
        : undefined;
  if (!key) return null;
  const breach = asBreachOfKeyOrNull({ told, key });
  if (!breach) return null;
  return {
    breach,
    also: MECH_BUDGET_KEYS_LISTED.flatMap((one) => {
      if (one === key || !(`broke.${one}` in told.figures)) return [];
      return asBreachOfKeyOrNull({ told, key: one }) ?? [];
    }),
  };
};

/** a figure that this kernel didn't give is told as its limit: it was that at the least */
const asBreachOfKeyOrNull = (input: {
  told: MechInvocationOfFile;
  key: MechBudgetKey;
}): MechBreachOfInvocation | null => {
  const { told, key } = input;
  const limit = told.limits[key];
  if (!limit) return null;
  const used = told.figures[`broke.${key}`] ?? limit.count;
  return asBreach({ key, used, limit });
};

const asBreach = (input: {
  key: MechBudgetKey;
  used: number;
  limit: { count: number; from: MechBudgetFrom };
}): MechBreachOfInvocation | null => {
  const { key, used } = input;
  const { count, from } = input.limit;
  switch (key) {
    // apart, since typescript can't match two keys at once to a duration's many forms
    case 'time.wall':
      return {
        kind: 'invocation',
        key,
        used: asIsoDurationOfMs({ ms: used }),
        limit: { value: asIsoDurationOfMs({ ms: count }), from },
      };
    case 'time.cpu':
      return {
        kind: 'invocation',
        key,
        used: asIsoDurationOfMs({ ms: used }),
        limit: { value: asIsoDurationOfMs({ ms: count }), from },
      };
    case 'iron.ram.size':
    case 'iron.disk.size':
      return {
        kind: 'invocation',
        key,
        used: `B ${used}`,
        limit: { value: asIsoQuantOfCount({ count, family: 'B' }), from },
      };
    case 'proc.width':
    case 'proc.depth':
      return {
        kind: 'invocation',
        key,
        used: `TASK ${used}`,
        limit: { value: `TASK ${count}`, from },
      };

    // a rate slows, and ends no one
    case 'iron.cpu.rate':
    case 'iron.disk.rate':
      return null;
  }
};
