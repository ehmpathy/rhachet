import type { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';
import type { BrainAuthScopeRead } from '@src/domain.operations/brain/auth/account/setBrainAuthAccountInUse';

import { asBrainAuthScopeLabel } from './asBrainAuthScopeLabel';

/**
 * .what = the human tree for `rhx brains auth use`
 * .why = case=3, case=4 — the proof is the account the scope reads before and after, each with the
 *   scope it came from, then the live clones that keep their prior account until their next spawn
 *   (case=7)
 * .note = an `unchanged` use shows only `after`: naught was written
 * .note = live clones are named, never warned of risk: a token never rotates, so none exists
 * .note = a landed use names, in one line, that it cannot see a revoke (case=5 [t2])
 */
export const asBrainAuthUseTree = (input: {
  outcome: 'landed' | 'unchanged';
  scope: BrainAuthScope;
  before: BrainAuthScopeRead | null;
  after: BrainAuthScopeRead;
  owner: string | null;
  clonesLive: string[];
  warns: string[];
}): string => {
  const header = `🧠 brains auth use --scope ${asScopeFlag({ scope: input.scope })}`;

  // already on the target: say so, and naught else but its warns
  if (input.outcome === 'unchanged')
    return [
      header,
      `   ├─ owner = ${input.owner ?? 'default'}`,
      `   ├─ after = ${asReadLabel({ read: input.after })}`,
      ...asWarnRows({ warns: input.warns }),
      `   └─ unchanged, ${asBrainAuthScopeLabel({ scope: input.scope })} already uses this account`,
    ].join('\n');

  // the compare, then the live clones, then the verdict
  return [
    header,
    `   ├─ owner = ${input.owner ?? 'default'}`,
    `   ├─ before = ${input.before ? asReadLabel({ read: input.before }) : 'none'}`,
    `   ├─ after = ${asReadLabel({ read: input.after })}`,
    ...asClonesLiveBranch({
      clonesLive: input.clonesLive,
      before: input.before,
    }),
    ...asWarnRows({ warns: input.warns }),
    '   ├─ use makes no provider call, so a revoked token lands too; rhx brains auth get reads it live',
    `   └─ landed, read back from ${asBrainAuthScopeLabel({ scope: input.scope })}`,
  ].join('\n');
};

/**
 * .what = one row per warn on the target: a near lapse, a capped week
 * .why = the use is allowed, so the warn sits above the verdict and never replaces it
 */
const asWarnRows = (input: { warns: string[] }): string[] =>
  input.warns.map((warn) => `   ├─ 🟡 ${warn}`);

/**
 * .what = a read as `email (org …) via <scope>`
 * .why = case=3 shows the compare on email and org; case=4 names the scope each came from
 */
const asReadLabel = (input: { read: BrainAuthScopeRead }): string =>
  `${input.read.email} (org ${input.read.orgId ?? 'unknown'}) via ${asBrainAuthScopeLabel({ scope: input.read.via })}`;

/**
 * .what = the `--scope` value a scope was named by
 * .why = a hint the tree prints must be runnable as typed, so it echoes the flag value, not a label
 */
const asScopeFlag = (input: { scope: BrainAuthScope }): string =>
  input.scope.kind === 'clone' ? `@:${input.scope.ref}` : input.scope.kind;

/**
 * .what = the live clones that keep the prior account until their next spawn
 * .why = case=7 — a live clone read its token at spawn; it moves at its next one, and naught is at
 *   risk meanwhile
 * .note = the scan covers this repo's clones alone; a scan that found none says so and names its
 *   bound, so silence never reads as "none anywhere"
 */
const asClonesLiveBranch = (input: {
  clonesLive: string[];
  before: BrainAuthScopeRead | null;
}): string[] => {
  if (!input.before) return [];
  if (input.clonesLive.length === 0)
    return ['   ├─ live clones in this repo = none seen'];
  const last = input.clonesLive.length - 1;
  return [
    `   ├─ live clones in this repo, on ${input.before.email} until their next spawn`,
    ...input.clonesLive.map(
      (address, index) => `   │  ${index === last ? '└─' : '├─'} ${address}`,
    ),
  ];
};
