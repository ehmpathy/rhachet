import { ConstraintError, MalfunctionError } from 'helpful-errors';

import type { BrainAuthUsage } from '@src/domain.objects/BrainAuthUsage';
import { asBrainAuthSlotUnlockHint } from '@src/domain.operations/brain/auth/account/slot/asBrainAuthSlotUnlockHint';

/**
 * .what = fail `get` by who must fix it, when no account could be read at all
 * .why = case=9 [t4], case=11 — the pool loop reads the exit code: a rate limit or an outage must
 *   tell it to back off (exit 1), never to treat the accounts as revoked; a table of only revoked,
 *   lapsed, or unscoped tokens needs a human's `set` (exit 2)
 * .note = one row read is enough for exit 0: the table is the answer, and each other row names its
 *   own fix (case=5, case=11 [t0])
 * .note = called after the render, so the table reaches stdout before the exit
 */
export const assertBrainAuthUsageReadable = (input: {
  usages: BrainAuthUsage[];
  owner: string | null;
}): void => {
  // an empty table is an answer: it names `set` as the next move
  if (input.usages.length === 0) return;

  // any row read is enough
  if (input.usages.some((usage) => usage.status === 'read')) return;
  // each account with what the provider answered, so an outage reads apart from a throttle (case=9 [t4])
  const statuses = asUsageStatusLabels({ usages: input.usages });

  // no row read: a fault a retry may cure outranks a token a human must renew
  const isAnyFault = input.usages.some(
    (usage) => usage.status === 'rate-limited' || usage.status === 'unreadable',
  );
  if (isAnyFault)
    throw new MalfunctionError('the usage read failed', {
      statuses,
      hint: 'the provider did not answer, or answered in a shape rhachet cannot read, and the tokens are not revoked; wait a few minutes, then retry. if it persists, file a defect at ehmpathy/rhachet',
    });

  // no row read, and the keyrack would not open: the unlock is the caller's to run
  if (input.usages.some((usage) => usage.status === 'locked'))
    throw new ConstraintError('no brain account could be read', {
      statuses,
      hint: asBrainAuthSlotUnlockHint({ owner: input.owner }),
    });

  // every token is revoked, lapsed, or unscoped: each needs a fresh mint
  throw new ConstraintError('no brain account could be read', {
    statuses,
    hint: 'each parked token needs a fresh mint: rhx brains auth set --account <email>, per account above',
  });
};

/**
 * .what = per row, `<email> = <status>`, with the provider's http status when it answered one
 * .why = the error names each account's own outcome, so a throttle reads apart from an outage
 */
const asUsageStatusLabels = (input: { usages: BrainAuthUsage[] }): string[] =>
  input.usages.map(
    (usage) =>
      `${usage.email} = ${usage.status}${asHttpSuffix({ http: usage.readHttpStatus })}${asFaultSuffix({ fault: usage.readFault })}`,
  );

/**
 * .what = ` · <kind>: <detail>` for a caught read fault, or naught
 * .why = r2 — a drift and an outage each name their cause in the error, never a bare `unreadable`
 */
const asFaultSuffix = (input: {
  fault: BrainAuthUsage['readFault'];
}): string =>
  input.fault === null ? '' : ` · ${input.fault.kind}: ${input.fault.detail}`;

/**
 * .what = ` (http N)` for an answered status, or naught
 * .why = a row the provider never answered has no http status to name
 */
const asHttpSuffix = (input: { http: number | null }): string =>
  input.http === null ? '' : ` (http ${input.http})`;
