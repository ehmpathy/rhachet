import { asIsoTimeStamp } from 'iso-time';

import { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';
import { BrainAuthUsage } from '@src/domain.objects/BrainAuthUsage';
import { BrainAuthUsageGift } from '@src/domain.objects/BrainAuthUsageGift';
import { BrainAuthUsageScope } from '@src/domain.objects/BrainAuthUsageScope';
import type { BrainAuthUsageWindow } from '@src/domain.objects/BrainAuthUsageWindow';

import { genSampleBrainAuthAccount } from './genSampleBrainAuthAccount';

/**
 * .what = one usage row of `brains auth get`, read or not
 * .why = the render, the exit judge, and the orchestrator suites all build rows of this shape
 *   (rule.require.shared-test-fixtures)
 * .note = every row names its account from its record; scopes are given as `grove`, `@:<ref>`,
 *   `tree <path>`, or `repo <path>`, with an optional env key that outranks the grove, and an
 *   optional stale mark per scope label
 * .note = emails are on `example.com` (rfc 2606); no real identity
 */
export const genSampleBrainAuthUsage = (input: {
  email: string;
  status: BrainAuthUsage['status'];
  plan?: string | null;
  windows?: BrainAuthUsageWindow[];
  gifts?: Array<{
    kind: BrainAuthUsageGift['kind'];
    count: number;
    usable: BrainAuthUsageGift['usable'];
    endsAt: string | null;
  }> | null; // null = the reset fields were unreadable
  sessionResetNow?: boolean;
  scopes?: string[];
  outrankedBy?: string | null;
  orphans?: Record<string, 'dead' | 'absent'>;
  tokenLapsesAt?: string | null;
  readHttpStatus?: number | null;
  readFault?: { kind: 'drift' | 'network'; detail: string } | null;
  weekStale?: { window: BrainAuthUsageWindow; readAt: string } | null;
}): BrainAuthUsage =>
  new BrainAuthUsage({
    email: input.email,
    account: genSampleBrainAuthAccount({ email: input.email }),
    plan: input.plan === undefined ? 'claude_max' : input.plan,
    status: input.status,
    readHttpStatus:
      input.readHttpStatus === undefined ? null : input.readHttpStatus,
    readFault: input.readFault === undefined ? null : input.readFault,
    windows: input.windows ?? [],
    gifts:
      input.gifts === null
        ? null
        : (input.gifts ?? []).map(
            (gift) =>
              new BrainAuthUsageGift({
                kind: gift.kind,
                count: gift.count,
                usable: gift.usable,
                endsAt:
                  gift.endsAt === null ? null : asIsoTimeStamp(gift.endsAt),
              }),
          ),
    sessionResetNow: input.sessionResetNow ?? false,
    scopes: (input.scopes ?? []).map((label) => {
      const scope = asSampleScope({ label });
      return new BrainAuthUsageScope({
        scope,
        outrankedBy: scope.kind === 'grove' ? (input.outrankedBy ?? null) : null,
        orphan: input.orphans?.[label] ?? null,
      });
    }),
    tokenLapsesAt:
      input.tokenLapsesAt === undefined
        ? asIsoTimeStamp('2027-11-01T00:00:00.000Z')
        : input.tokenLapsesAt === null
          ? null
          : asIsoTimeStamp(input.tokenLapsesAt),
    weekStale: input.weekStale
      ? {
          window: input.weekStale.window,
          readAt: asIsoTimeStamp(input.weekStale.readAt),
        }
      : null,
  });

/**
 * .what = a scope from its short label: `grove`, `@:<ref>`, `tree <path>`, `repo <path>`
 */
const asSampleScope = (input: { label: string }): BrainAuthScope => {
  if (input.label === 'grove') return new BrainAuthScope({ kind: 'grove', ref: null });
  if (input.label.startsWith('@:'))
    return new BrainAuthScope({ kind: 'clone', ref: input.label.slice(2) });
  if (input.label.startsWith('tree '))
    return new BrainAuthScope({ kind: 'tree', ref: input.label.slice(5) });
  return new BrainAuthScope({ kind: 'repo', ref: input.label.slice(5) });
};
