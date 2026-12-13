import { asErrorClassText } from '@src/utils/asErrorClassText';

/**
 * .what = the row of one enrolled actor in the `🧢 apply hooks to enrolled actors` tree: its
 *   label, and the detail that hangs beneath it as a leaf
 * .why = a derivation that faulted must read as a fault, never as a quiet actor with no
 *   change. the label takes the shape the brain rows use in `🪝 apply hooks to brains`: a `✗`
 *   marker; the error's class is read off the error rather than asserted over it. the detail
 *   sits on its own leaf, so no `:` runs the actor into its tally (rule.forbid.colons-in-stdout)
 *
 * .note = the actor exid is rendered WHOLE — it is the actor's entire name and a copyable
 *   `@<exid>` address (`define.address-sigils`)
 * .note = an actor with naught to change has no detail; its label stands alone
 */
export const asEnrolledActorHookSyncRow = (input: {
  actorExid: string;
  outcome: { changes: string } | { error: unknown };
}): { label: string; detail: string | null } => {
  if ('error' in input.outcome)
    return {
      label: `✗ ${input.actorExid}`,
      detail: asErrorClassText({ error: input.outcome.error }),
    };
  const { changes } = input.outcome;
  return { label: input.actorExid, detail: changes || null };
};
