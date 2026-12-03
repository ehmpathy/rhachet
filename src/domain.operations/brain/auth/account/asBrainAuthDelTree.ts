import type { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';
import { asTreeBranch } from '@src/utils/asTreeBranch';

import { asBrainAuthScopeLabel } from './asBrainAuthScopeLabel';

/**
 * .what = the human tree for `rhx brains auth del`
 * .why = case=12 — a plan names what would be forgotten; an apply names what was, read back
 * .note = a stale copy at a gone checkout is named beside the keyrack and the record (case=13)
 * .note = no token ever reaches this render
 */
export const asBrainAuthDelTree = (input: {
  owner: string | null;
  mode: 'plan' | 'apply';
  email: string;
  outcome: 'planned' | 'forgotten' | 'absent';
  forgets: Array<'keyrack' | 'record'>;
  sweeps: BrainAuthScope[];
}): string => {
  const header = `🧠 brains auth del --account ${input.email} --mode ${input.mode}`;
  const ownerLine = `   ├─ owner = ${input.owner ?? 'default'}`;

  // naught parked under this email
  if (input.outcome === 'absent')
    return [header, ownerLine, '   └─ absent, naught to forget'].join('\n');

  // what is (or would be) forgotten
  const items = [
    ...input.forgets,
    ...input.sweeps.map(
      (scope) => `stale copy at ${asBrainAuthScopeLabel({ scope })} (absent)`,
    ),
  ];
  const forgetLines = items.map((what, index) => {
    const { branch } = asTreeBranch({ index, count: items.length });
    return `   │  ${branch} ${what}`;
  });
  const last =
    input.outcome === 'planned'
      ? [
          '   └─ plan, naught written',
          '      └─ to forget it, rerun with --mode apply',
        ]
      : [
          '   └─ forgotten, read back from the keyrack; the token was not revoked at the provider',
        ];
  return [
    header,
    ownerLine,
    `   ├─ ${input.outcome === 'planned' ? 'would forget' : 'forgot'}`,
    ...forgetLines,
    ...last,
  ].join('\n');
};
