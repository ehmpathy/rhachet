import type { IsoTimeStamp } from 'iso-time';

import type { BrainAuthAccount } from '@src/domain.objects/BrainAuthAccount';
import type { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';

import { asBrainAuthScopeLabel } from './asBrainAuthScopeLabel';

/**
 * .what = the human tree for `rhx brains auth set`: the account parked, its org and plan, when its
 *   token lapses, and any scopes a renewal rewrote
 * .why = case=1 — the human sees which account landed and until when, and never a token
 */
export const asBrainAuthSetTree = (input: {
  account: BrainAuthAccount;
  plan: string | null;
  lapsesAt: IsoTimeStamp;
  outcome: 'stored' | 'renewed';
  scopesRenewed: BrainAuthScope[];
  owner: string | null;
  key: string;
  brainCliFound: boolean;
}): string => {
  const lapse = input.lapsesAt.slice(0, 10);

  // the mint needs no cli, but a clone does; name the gap before the human tries a spawn
  const cliLines = input.brainCliFound
    ? []
    : [
        `   ├─ 🟡 no ${input.account.brain} cli on PATH; no clone can spend this token until it is installed (pnpm add -g @anthropic-ai/claude-code)`,
      ];
  const scopeLines = input.scopesRenewed.length
    ? [
        '   ├─ scopes rewritten with the new token (live clones take it at their next spawn)',
        ...input.scopesRenewed.map(
          (scope, index) =>
            `   │  ${index === input.scopesRenewed.length - 1 ? '└─' : '├─'} ${asBrainAuthScopeLabel({ scope })}`,
        ),
      ]
    : [];
  return [
    '🧠 brains auth set',
    `   ├─ owner = ${input.owner ?? 'default'}`,
    `   ├─ ${input.account.email}`,
    `   │  ├─ org = ${input.account.orgId ?? 'unknown'}`,
    `   │  ├─ plan = ${input.plan ?? 'unknown'}`,
    `   │  ├─ key = ${input.key}`,
    `   │  └─ token lapses ${lapse}`,
    `   ├─ ${input.outcome === 'renewed' ? `renewed · lapses ${lapse}` : 'stored'}`,
    ...scopeLines,
    ...cliLines,
    `   └─ next = rhx brains auth use --account ${input.account.email} --scope grove`,
  ].join('\n');
};
