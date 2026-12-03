import { MalfunctionError } from 'helpful-errors';
import { asIsoTimeStamp, type IsoTimeStamp } from 'iso-time';

import { BrainAuthUsageGift } from '@src/domain.objects/BrainAuthUsageGift';
import { BrainAuthUsageWindow } from '@src/domain.objects/BrainAuthUsageWindow';
import {
  asClaudeUsageReplyDrift,
  CLAUDE_USAGE_WINDOW_FIELDS,
} from '@src/domain.operations/brain/auth/account/claude/asClaudeUsageReplyDrift';
import { isClaudeTimeStampUnparseable } from '@src/domain.operations/brain/auth/account/claude/isClaudeTimeStampUnparseable';

/**
 * .what = the next move a usage reply drift names
 * .why = a drift is no caller fault, and no retry cures it; the fix is a defect report
 */
const CLAUDE_USAGE_DRIFT_HINT =
  "the provider's usage reply shape drifted; file a defect at ehmpathy/rhachet with these keys";

/**
 * .what = cast a claude `/api/oauth/usage` reply into the facts `get` reads from it: the windows,
 *   the saved resets, and whether a session reset is offered now
 * .why = isolates the provider's shape, so the rest of rhachet reads only domain objects; the
 *   account, its scopes, and its lapse come from local records, never from this reply
 * .note
 *   - a window present as `null` means the plan has no such limit, and is omitted
 *   - a reply that drifted (`asClaudeUsageReplyDrift`) fails loud; a caller that must not halt on
 *     drift checks that detector first
 *   - saved resets are read only when the endpoint saw the claude cli (no `ineligible_reason`);
 *     else they are unknown (null), never none
 *   - a grant is `full` when it clears the week window, else `partial` (measured on a real seat
 *     2026-11-23: the "full limit reset" clears `seven_day`; a model-launch reset clears only
 *     `seven_day_overage_included`); the grant's `type` field reads the other way, so it is not used
 */
export const asBrainAuthUsageReadFromClaudeReply = (input: {
  reply: unknown;
}): {
  windows: BrainAuthUsageWindow[];
  gifts: BrainAuthUsageGift[] | null;
  sessionResetNow: boolean;
} => {
  // reject a reply that drifted from the shape we read
  const drift = asClaudeUsageReplyDrift({ reply: input.reply });
  if (drift)
    throw new MalfunctionError(drift.reason, {
      keys: drift.keys,
      hint: CLAUDE_USAGE_DRIFT_HINT,
    });
  const record = input.reply as Record<string, unknown>; // external json, shape checked by the drift detector

  // cast each window the reply holds
  const windows = CLAUDE_USAGE_WINDOW_FIELDS.flatMap(({ field, slug }) => {
    const window = record[field];
    if (window === null) return [];
    return [asBrainAuthUsageWindowFromClaudeWindow({ window, slug })];
  });

  return {
    windows,
    gifts: asGiftsFromClaudeReply({ record }),
    sessionResetNow: isSessionResetOfferedNow({ record }),
  };
};

/**
 * .what = cast one claude window `{ utilization, resets_at }` into a BrainAuthUsageWindow
 * .why = utilization is a percent; the domain holds a share from 0 to 1
 * .note = called only after the drift detector passed, so utilization is a number
 */
const asBrainAuthUsageWindowFromClaudeWindow = (input: {
  window: unknown;
  slug: BrainAuthUsageWindow['slug'];
}): BrainAuthUsageWindow => {
  const window = input.window as Record<string, unknown>; // external json, checked by the drift detector
  const utilization = window.utilization as number; // a number, per the drift detector
  return new BrainAuthUsageWindow({
    slug: input.slug,
    usedShare: utilization / 100,
    resetsAt: asIsoTimeStampOrNull({ value: window.resets_at }),
    capped: utilization >= 100,
  });
};

/**
 * .what = the saved resets the reply holds, grouped by kind, when usable, and expiry
 * .why = case=2 — one row per group, so three launch resets that share an expiry read as one row
 * .note = null (unknown) when the reply holds no readable grant data: no `cedar_ember`, no grant
 *   list, a grant with no numeric `resets_left`, or the endpoint did not see the claude cli. an
 *   unknown must never read as none, so a human never skips a reset they hold
 * .note = an empty list means the provider holds none
 */
const asGiftsFromClaudeReply = (input: {
  record: Record<string, unknown>;
}): BrainAuthUsageGift[] | null => {
  // unknown when the reply holds no grant data the cli may read
  const cedarEmber = input.record.cedar_ember as
    | { grants?: unknown; ineligible_reason?: unknown }
    | null
    | undefined; // external json, narrowed by the checks below
  if (!cedarEmber || typeof cedarEmber !== 'object') return null;
  if (cedarEmber.ineligible_reason) return null;
  if (!Array.isArray(cedarEmber.grants)) return null;

  // unknown when any grant's count cannot be read; a guess of zero would hide a held reset
  const isCountUnreadable = cedarEmber.grants.some(
    (grant) =>
      typeof (grant as Record<string, unknown> | null)?.resets_left !==
      'number', // external json, typeof-checked here
  );
  if (isCountUnreadable) return null;

  // unknown when any grant's expiry is present but not a time; the cast would throw on it (r7)
  const isEndsAtUnreadable = cedarEmber.grants.some((grant) =>
    isClaudeTimeStampUnparseable({
      value: (grant as Record<string, unknown> | null)?.ends_at, // external json, checked by the call
    }),
  );
  if (isEndsAtUnreadable) return null;

  // one gift per grant that has a reset left
  const gifts = cedarEmber.grants.flatMap((grant) =>
    asGiftFromClaudeGrant({ grant }),
  );

  // merge gifts that share kind, usability, and expiry; full first, then by expiry
  const groups = new Map<string, BrainAuthUsageGift>();
  for (const gift of gifts) {
    const key = `${gift.kind}|${gift.usable}|${gift.endsAt ?? ''}`;
    const prior = groups.get(key);
    groups.set(
      key,
      new BrainAuthUsageGift({
        ...gift,
        count: (prior?.count ?? 0) + gift.count,
      }),
    ); // deliberate mutation: a local accumulator, never leaked
  }
  return [...groups.values()].sort(
    (one, two) =>
      Number(one.kind === 'partial') - Number(two.kind === 'partial') ||
      (one.endsAt ?? '').localeCompare(two.endsAt ?? ''),
  );
};

/**
 * .what = one claude grant as a gift, or none when it has no reset left
 * .why = vision, what `get` shows — a saved reset is a 🎁 full or 🎀 partial row; an empty grant
 *   would read as a reset a human cannot spend
 */
const asGiftFromClaudeGrant = (input: {
  grant: unknown;
}): BrainAuthUsageGift[] => {
  const grant = (input.grant ?? {}) as Record<string, unknown>; // external json, typeof-checked below
  const count = typeof grant.resets_left === 'number' ? grant.resets_left : 0;
  if (count <= 0) return [];
  const clears = Array.isArray(grant.clears) ? grant.clears : [];
  return [
    new BrainAuthUsageGift({
      kind: clears.includes('seven_day') ? 'full' : 'partial',
      count,
      usable: asGiftUsableFromClaudeGrant({ grant }),
      endsAt: asIsoTimeStampOrNull({ value: grant.ends_at }),
    }),
  ];
};

/**
 * .what = when a claude grant may be spent
 * .why = a reset usable only at the limit is not one a human can spend now; the row says which
 * .note = `usable_now` wins; else `use_requires_limit` marks one spendable at the limit; else held
 */
const asGiftUsableFromClaudeGrant = (input: {
  grant: Record<string, unknown>;
}): BrainAuthUsageGift['usable'] => {
  if (input.grant.usable_now === true) return 'now';
  if (input.grant.use_requires_limit === true) return 'at-limit';
  return 'later';
};

/**
 * .what = whether the reply offers a session reset now
 * .why = a session reset on offer joins the 🎁 row, so a human sees it before the session caps
 * .note = `juniper_tide.available`, read on a real seat 2026-11-23
 */
const isSessionResetOfferedNow = (input: {
  record: Record<string, unknown>;
}): boolean => {
  const juniperTide = input.record.juniper_tide as
    | { available?: unknown }
    | null
    | undefined; // external json, narrowed next
  return juniperTide?.available === true;
};

/**
 * .what = a provider timestamp as an iso stamp, or null when absent or blank
 * .why = the provider sends `""` for a reset it does not know; that is no time, never epoch zero
 */
const asIsoTimeStampOrNull = (input: {
  value: unknown;
}): IsoTimeStamp | null =>
  typeof input.value === 'string' && input.value.length > 0
    ? asIsoTimeStamp(new Date(input.value))
    : null;
