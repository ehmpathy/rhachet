import type { IsoTimeStamp } from 'iso-time';

import type { BrainAuthUsage } from '@src/domain.objects/BrainAuthUsage';
import type { BrainAuthUsageGift } from '@src/domain.objects/BrainAuthUsageGift';
import type { BrainAuthUsageScope } from '@src/domain.objects/BrainAuthUsageScope';
import type { BrainAuthUsageWindow } from '@src/domain.objects/BrainAuthUsageWindow';
import { asBrainAuthScopeLabel } from '@src/domain.operations/brain/auth/account/asBrainAuthScopeLabel';
import { asBrainAuthSetHint } from '@src/domain.operations/brain/auth/account/asBrainAuthSetHint';
import { asTimeUntilHuman } from '@src/domain.operations/brain/auth/account/asTimeUntilHuman';
import { isBrainAuthTokenLapseNear } from '@src/domain.operations/brain/auth/account/isBrainAuthTokenLapseNear';
import { asBrainAuthKeyrackOwnerFlag } from '@src/domain.operations/brain/auth/account/slot/asBrainAuthKeyrackOwnerFlag';
import { asBrainAuthSlotUnlockHint } from '@src/domain.operations/brain/auth/account/slot/asBrainAuthSlotUnlockHint';
import { asTreeBranch } from '@src/utils/asTreeBranch';

/**
 * .what = the human tree for `rhx brains auth get`: one branch per account
 * .why = case=2 — a human sees at a glance where each account is in use, which has headroom, when
 *   each window resets, what resets are saved, and when each token lapses
 * .note = a capped window reads `capped`, never a high percent, so "unusable until reset" is plain
 * .note = no token ever reaches this render; it reads only the usage domain object
 */
export const asBrainAuthUsageTree = (input: {
  usages: BrainAuthUsage[];
  keyrack: 'found' | 'absent';
  owner: string | null;
  now: IsoTimeStamp;
}): string => {
  // the owner leads, so a read of the wrong keyrack is plain at a glance
  const ownerLine = `   ├─ owner = ${input.owner ?? 'default'}`;

  // no keyrack for the owner: no account can be parked until it is made (D9)
  if (input.keyrack === 'absent')
    return [
      '🧠 brains auth get',
      ownerLine,
      '   └─ no keyrack for this owner, so no accounts parked',
      `      └─ make one via \`rhx keyrack init${asBrainAuthKeyrackOwnerFlag({ owner: input.owner })}\`, then park an account via \`rhx brains auth set --account <email>\``,
    ].join('\n');

  // no account at all: name the next move
  if (input.usages.length === 0)
    return [
      '🧠 brains auth get',
      ownerLine,
      '   └─ no accounts parked',
      '      └─ park one via `rhx brains auth set --account <email>`',
    ].join('\n');

  // one branch per account
  const lines = input.usages.flatMap((usage, index) => {
    const { branch, stem } = asTreeBranch({
      index,
      count: input.usages.length,
    });
    const rows = asUsageRows({ usage, owner: input.owner, now: input.now });
    return [
      `   ${branch} ${usage.email}`,
      ...rows.map((row, rowIndex) => {
        const { branch: rowBranch } = asTreeBranch({
          index: rowIndex,
          count: rows.length,
        });
        return `   ${stem}${rowBranch} ${row}`;
      }),
    ];
  });
  return ['🧠 brains auth get', ownerLine, ...lines].join('\n');
};

/**
 * .what = the rows under one account: where it is in use, then its usage or why it was not read,
 *   then its token's lapse
 * .why = an unread row still names its scopes, its cause, and its fix, so no row is a dead end
 */
const asUsageRows = (input: {
  usage: BrainAuthUsage;
  owner: string | null;
  now: IsoTimeStamp;
}): string[] => [
  ...asScopesRows({ usage: input.usage }),
  ...(input.usage.plan ? [`plan = ${input.usage.plan}`] : []),
  ...asStatusRows(input),
  ...asLapseRows({ usage: input.usage, now: input.now }),
];

/**
 * .what = where the account is in use, the env key that outranks its grove, if any, and each copy
 *   no spawn will read again
 * .why = case=2 [t2] — a clone of this env spends the env credential, so the grove's account is
 *   marked, and the row names the key to unset; case=13 — a dead clone's or a gone checkout's copy
 *   is marked, and the row names what sweeps it
 */
const asScopesRows = (input: { usage: BrainAuthUsage }): string[] => {
  if (input.usage.scopes.length === 0) return ['parked'];
  const labels = input.usage.scopes.map((held) => asScopeHeldLabel({ held }));
  const outrankedBy = input.usage.scopes.find(
    (held) => held.outrankedBy,
  )?.outrankedBy;
  const isDeadHeld = input.usage.scopes.some((held) => held.orphan === 'dead');
  const isAbsentHeld = input.usage.scopes.some(
    (held) => held.orphan === 'absent',
  );
  return [
    `in use (${labels.join(', ')})`,
    ...(outrankedBy
      ? [
          `a clone of this env spends ${outrankedBy}, not ${input.usage.email}; unset ${outrankedBy} to spend it`,
        ]
      : []),
    ...(isDeadHeld
      ? [
          'a dead clone keeps a stale copy; rhx clone prune --mode apply sweeps it',
        ]
      : []),
    ...(isAbsentHeld
      ? [
          'a gone checkout keeps a stale copy; no spawn reads it, and a del of the account sweeps it',
        ]
      : []),
  ];
};

/**
 * .what = one scope as the row names it, with its outranker or its stale mark
 * .why = case=2 [t2], case=13 — a human sees a copy an env key outranks, or one no spawn reads, as
 *   apart from a seat in use
 */
const asScopeHeldLabel = (input: { held: BrainAuthUsageScope }): string => {
  const label = asBrainAuthScopeLabel({ scope: input.held.scope });
  if (input.held.outrankedBy)
    return `${label} outranked by env ${input.held.outrankedBy}`;
  if (input.held.orphan) return `${label} (${input.held.orphan})`;
  return label;
};

/**
 * .what = the usage of a read account, or the cause and fix of one not read
 * .why = case=5, case=9 — a row that could not be read still says why, and names the command
 *   that cures it
 */
const asStatusRows = (input: {
  usage: BrainAuthUsage;
  owner: string | null;
  now: IsoTimeStamp;
}): string[] => {
  const hint = asBrainAuthSetHint({ email: input.usage.email });
  if (input.usage.status === 'read')
    return [
      ...input.usage.windows.map((window) =>
        asWindowRow({ window, now: input.now }),
      ),
      ...asWeekAbsentRows({ usage: input.usage }),
      ...(input.usage.gifts === null
        ? ['saved resets = unknown (the reply held no readable reset data)']
        : asGiftRows({
            gifts: input.usage.gifts,
            sessionResetNow: input.usage.sessionResetNow,
          })),
    ];
  return [
    asStatusUnreadRow({ usage: input.usage, owner: input.owner, hint }),
    ...asStaleRows(input),
  ];
};

/**
 * .what = a row that says the plan sets no weekly limit, when a read account has no week window
 * .why = vision `get × no weekly limit` — an account with no week row would read bare, as if its
 *   week were unknown
 */
const asWeekAbsentRows = (input: { usage: BrainAuthUsage }): string[] =>
  input.usage.windows.some((window) => window.slug === 'week')
    ? []
    : ['week = no weekly limit on this plan'];

/**
 * .what = the cause and fix of a row not read, in one line
 * .why = case=5, case=9 [t3], case=11 — a fault a retry may cure reads distinct from a token a
 *   human must renew, so neither is mistaken for the other
 */
const asStatusUnreadRow = (input: {
  usage: BrainAuthUsage;
  owner: string | null;
  hint: string;
}): string => {
  if (input.usage.status === 'lapsed')
    return `lapsed${input.usage.tokenLapsesAt ? ` ${input.usage.tokenLapsesAt.slice(0, 10)}` : ''} · re-mint with ${input.hint}`;
  if (input.usage.status === 'revoked')
    return `revoked · re-mint with ${input.hint}`;
  if (input.usage.status === 'absent')
    return `absent · the keyrack no longer holds this token · re-mint with ${input.hint}`;
  if (input.usage.status === 'lacks-scope')
    return `unreadable · token lacks user:profile · re-mint with ${input.hint}`;
  if (input.usage.status === 'rate-limited')
    return 'rate-limited · the provider asked to wait; not revoked, retry later';
  if (input.usage.status === 'locked')
    return `locked · the keyrack holds this token but will not open it; run ${asBrainAuthSlotUnlockHint({ owner: input.owner })}`;
  if (input.usage.readFault?.kind === 'drift')
    return `unreadable · the reply drifted from the shape rhachet reads (${input.usage.readFault.detail}); file a defect at ehmpathy/rhachet`;
  if (input.usage.readFault?.kind === 'network')
    return `unreadable · server or network (${input.usage.readFault.detail}); a retry may help`;
  return 'unreadable · server or network; a retry may help';
};

/**
 * .what = the week from the last read that answered, tagged stale
 * .why = case=11 [t0] — a row not read must not hide its week
 */
const asStaleRows = (input: {
  usage: BrainAuthUsage;
  now: IsoTimeStamp;
}): string[] =>
  input.usage.weekStale
    ? [
        `${asWindowRow({ window: input.usage.weekStale.window, now: input.now })} (stale ${input.usage.weekStale.readAt.slice(0, 10)})`,
      ]
    : [];

/**
 * .what = the token's lapse, with the renew once it is near
 * .why = case=2 — a lapse three weeks out names the `set` that renews it; a far one is a plain date
 */
const asLapseRows = (input: {
  usage: BrainAuthUsage;
  now: IsoTimeStamp;
}): string[] => {
  if (!input.usage.tokenLapsesAt || input.usage.status === 'lapsed') return [];
  const date = input.usage.tokenLapsesAt.slice(0, 10);
  const until = asTimeUntilHuman({
    at: input.usage.tokenLapsesAt,
    now: input.now,
  });
  const isNear = isBrainAuthTokenLapseNear({
    lapsesAt: input.usage.tokenLapsesAt,
    now: input.now,
  });
  if (!isNear) return [`token lapses ${date} (${until})`];
  return [
    `token lapses ${date} (${until}) · renew with ${asBrainAuthSetHint({ email: input.usage.email })}`,
  ];
};

/**
 * .what = one window as a row, e.g. `week = ████░░░░░░ 42% used, resets in 4d`
 * .why = a used share and its reset side by side are the pick the pool loop makes (case=10); the
 *   bar lets a human compare accounts down the column at a glance
 */
const asWindowRow = (input: {
  window: BrainAuthUsageWindow;
  now: IsoTimeStamp;
}): string => {
  const share = input.window.capped
    ? 'capped'
    : `${Math.round(input.window.usedShare * 100)}% used`;
  const bar = asUsageBar({ window: input.window });
  const reset = asWindowResetLabel({ window: input.window, now: input.now });
  return `${input.window.slug} = ${bar} ${share}, ${reset}`;
};

const USAGE_BAR_CELLS = 10;

/**
 * .what = a window's used share as a bar of ten cells, e.g. `████░░░░░░`
 * .why = cells fill by the nearest tenth; a capped window is full, whatever share the provider sent
 */
const asUsageBar = (input: { window: BrainAuthUsageWindow }): string => {
  const share = input.window.capped ? 1 : input.window.usedShare;
  const filled = Math.min(
    USAGE_BAR_CELLS,
    Math.max(0, Math.round(share * USAGE_BAR_CELLS)),
  );
  return '█'.repeat(filled) + '░'.repeat(USAGE_BAR_CELLS - filled);
};

/**
 * .what = a window's reset, e.g. `resets in 4d`
 * .why = a window with no reset time and no use has not opened yet; one with use but no reset
 *   time has opened, and its reset is simply not reported. two facts, two labels
 */
const asWindowResetLabel = (input: {
  window: BrainAuthUsageWindow;
  now: IsoTimeStamp;
}): string => {
  if (input.window.resetsAt)
    return `resets in ${asTimeUntilHuman({ at: input.window.resetsAt, now: input.now })}`;
  if (input.window.usedShare > 0 || input.window.capped) return 'reset unknown';
  return 'not yet opened';
};

/**
 * .what = the saved resets as rows, one per kind: 🎁 full, then 🎀 partial
 * .why = vision, what `get` shows — one row per kind, only when the account holds one; a session
 *   reset on offer joins the 🎁 row, or stands as its own 🎁 row when no full reset is held
 * .note = the json keeps each group apart (kind, usable, expiry), for a caller that picks by them
 */
const asGiftRows = (input: {
  gifts: BrainAuthUsageGift[];
  sessionResetNow: boolean;
}): string[] => {
  const full = asGiftRowOfKind({ gifts: input.gifts, kind: 'full' });
  const partial = asGiftRowOfKind({ gifts: input.gifts, kind: 'partial' });
  const session = input.sessionResetNow ? 'session reset available now' : null;
  const rowFull = full
    ? `🎁 ${full}${session ? ` · ${session}` : ''}`
    : session
      ? `🎁 ${session}`
      : null;
  return [rowFull, partial ? `🎀 ${partial}` : null].filter(
    (row): row is string => row !== null,
  );
};

/**
 * .what = the saved resets of one kind as one row body, e.g. `3 saved · 1 usable now · expires 2026-12-10`
 * .why = vision — `N saved · usable now | usable at your limit | K usable now · expires <date>`
 * .note = the expiry named is the soonest, since that is the reset a human loses first (F39)
 */
const asGiftRowOfKind = (input: {
  gifts: BrainAuthUsageGift[];
  kind: BrainAuthUsageGift['kind'];
}): string | null => {
  const gifts = input.gifts.filter((gift) => gift.kind === input.kind);
  const total = gifts.reduce((sum, gift) => sum + gift.count, 0);
  if (total === 0) return null;
  const countOf = (usable: BrainAuthUsageGift['usable']) =>
    gifts
      .filter((gift) => gift.usable === usable)
      .reduce((sum, gift) => sum + gift.count, 0);
  const usable = asGiftUsableLabel({
    total,
    now: countOf('now'),
    atLimit: countOf('at-limit'),
  });
  const endsSoonest = gifts
    .map((gift) => gift.endsAt)
    .filter((endsAt): endsAt is NonNullable<typeof endsAt> => endsAt !== null)
    .sort()[0];
  const expires = endsSoonest ? ` · expires ${endsSoonest.slice(0, 10)}` : '';
  return `${total} saved · ${usable}${expires}`;
};

/**
 * .what = when the resets of one kind may be spent: all now, all at the limit, or how many now
 * .why = vision, what `get` shows — three labels, so a human knows whether a reset can be spent
 *   before the window caps
 */
const asGiftUsableLabel = (input: {
  total: number;
  now: number;
  atLimit: number;
}): string => {
  if (input.now === input.total) return 'usable now';
  if (input.atLimit === input.total) return 'usable at your limit';
  return `${input.now} usable now`;
};
