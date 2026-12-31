import { asErrorClassText } from '@src/utils/asErrorClassText';
import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

import { asHookFaultFieldLines } from '../init/hooks/asHookFaultFieldLines';
import { asBrainDirBootScopeLabel } from './asBrainDirBootScopeLabel';
import type { BrainDirBootRender } from './BrainDirBootRender';

/**
 * .what = each role that a boot was written without → its lines for a human: which boots, why, and the fix
 * .why = the brain boots, so this is the one word that a role is not in it (F142)
 *
 * .note = a role that breaks does so for each actor that has it, so it is told once, with each boot named
 */
export const asRoleBootsSkippedLines = (input: {
  renders: Pick<BrainDirBootRender, 'scope' | 'skipped'>[];
}): string[] => {
  const all = input.renders.flatMap(({ scope, skipped }) =>
    skipped.flatMap(({ ref, error }) => [
      {
        role: `${ref.repo}/${ref.role}`,
        text: asErrorClassText({ error }),
        error,
        boot: asBrainDirBootScopeLabel({ scope }),
      },
    ]),
  );
  const firsts = all.filter(
    (one, index) =>
      all.findIndex(
        ({ role, text }) => role === one.role && text === one.text,
      ) === index,
  );
  return firsts.flatMap(({ role, text, error }) => [
    `✗ ${role} is left out of boot.md`,
    ...asTreeNodeLines({
      nodes: [
        text,
        ...asHookFaultFieldLines({ error }),
        {
          text: 'the brain boots without it, in',
          below: all.flatMap((one) =>
            one.role === role && one.text === text ? [one.boot] : [],
          ),
        },
      ],
      indent: '   ',
    }),
  ]);
};
