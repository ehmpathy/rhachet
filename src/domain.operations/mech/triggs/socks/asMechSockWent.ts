import type { MechSockTriggCause } from '@src/domain.objects/mech/MechSockEventRecord';
import type { MechInvocationRan } from '@src/domain.operations/mech/invocation/execMechInvocation';

/** the exit by which a skill itself says that no later try will do */
const EXIT_NEVER = 2;

/**
 * .what = how a sock's invocation went, for the events it had → does that spend a try, and what is their cause now
 *
 * .note = `undone` says naught of the events: it had no place, a quarantine came, its peers filled a sum, or
 *   someone cut it short. so it spends no try (F197, F301)
 * .note = `begun`: naught of one that was refused ever ran, so an event it had keeps the cause it had
 * .note = by the outcome, and never by a bare code: a skill may exit 201 by itself
 */
export const asMechSockWent = (
  ran: Pick<MechInvocationRan, 'outcome' | 'exit'>,
):
  | { went: 'well' }
  | {
      went: 'bad' | 'undone';
      cause: MechSockTriggCause;
      begun: 'yes' | 'no';

      /** `never`: the skill's own word that no later try will do */
      later: 'maybe' | 'never';
    } => {
  const { outcome, exit } = ran;
  const asBad = (cause: MechSockTriggCause) =>
    ({ went: 'bad', cause, begun: 'yes', later: 'maybe' }) as const;
  const asUndone = (cause: MechSockTriggCause, begun: 'yes' | 'no') =>
    ({ went: 'undone', cause, begun, later: 'maybe' }) as const;
  const asEnded = (code: number) =>
    code === 0
      ? ({ went: 'well' } as const)
      : ({
          went: 'bad',
          cause: `exit ${code}`,
          begun: 'yes',
          later: code === EXIT_NEVER ? 'never' : 'maybe',
        } as const);
  if (!outcome) return asEnded(exit);
  if (outcome.how === 'ended') return asEnded(outcome.exit);
  if (outcome.how === 'refused') return asUndone(outcome.cause, 'no');
  if (outcome.how !== 'cancelled') return asBad(outcome.how);
  const { cause } = outcome;
  const isOfOthers =
    cause === 'interrupted' ||
    ('spentBy' in outcome && outcome.spentBy === 'peers');
  return isOfOthers ? asUndone(cause, 'yes') : asBad(cause);
};
