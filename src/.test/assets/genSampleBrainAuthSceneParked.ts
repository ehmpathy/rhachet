import { asIsoTimeStamp, type IsoTimeStamp } from 'iso-time';
import { genTempDir } from 'test-fns';

import type { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';
import { setBrainAuthAccount } from '@src/domain.operations/brain/auth/account/setBrainAuthAccount';
import { setBrainAuthAccountInUse } from '@src/domain.operations/brain/auth/account/setBrainAuthAccountInUse';

import { genMockedContextBrainAuthAccount } from './genMockedContextBrainAuthAccount';
import { genSampleBrainAuthAccount } from './genSampleBrainAuthAccount';

/**
 * .what = a temp home with sample accounts a@, b@, c@ known to the fake provider, and the named
 *   ones parked through the real `set`
 * .why = each brains auth suite that reads holders or slots starts from records and slots exactly
 *   as `set` writes them, and puts accounts at scopes through the real `use`
 *   (rule.require.shared-test-fixtures)
 * .note = emails are on `example.com` (rfc 2606); tokens are plain labels, never a real key shape
 */
export const genSampleBrainAuthSceneParked = async (input: {
  slug: string;
  emails: string[];
  lapsesAt?: string;
  usage?: {
    replies?: Record<string, unknown>;
    rateLimited?: string[];
    lacksScope?: string[];
  };
  keyrack?: { locked?: string[]; emptied?: string[]; absent?: boolean };
}) => {
  const home = genTempDir({ slug: input.slug });
  const now: IsoTimeStamp = asIsoTimeStamp('2026-11-23T00:00:00.000Z');
  const mocked = genMockedContextBrainAuthAccount({
    accounts: [
      genSampleBrainAuthAccount({ email: 'a@example.com', orgId: 'org-a' }),
      genSampleBrainAuthAccount({ email: 'b@example.com', orgId: 'org-b' }),
      genSampleBrainAuthAccount({ email: 'c@example.com', orgId: 'org-c' }),
    ],
    options: {
      lapsesAt: input.lapsesAt,
      usageReplies: input.usage?.replies,
      usageRateLimited: input.usage?.rateLimited,
      usageLacksScope: input.usage?.lacksScope,
      slotLocked: input.keyrack?.locked,
      slotEmptied: input.keyrack?.emptied,
      keyrackAbsent: input.keyrack?.absent,
    },
  });
  for (const email of input.emails) {
    mocked.approveAs({ email });
    await setBrainAuthAccount({ owner: null, email, home }, mocked.context);
  }

  // put an account to use at a scope, through the real `use`
  const use = (args: {
    email: string;
    scope: BrainAuthScope;
    cwd?: string;
    env?: NodeJS.ProcessEnv;
  }) =>
    setBrainAuthAccountInUse(
      {
        owner: null,
        home,
        brain: 'claude',
        email: args.email,
        scope: args.scope,
        cwd: args.cwd ?? home,
        env: args.env ?? {},
        now,
      },
      mocked.context,
    );
  return { home, now, mocked, use };
};
