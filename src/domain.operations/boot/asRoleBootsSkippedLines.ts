import { ConstraintError, MalfunctionError } from 'helpful-errors';

import { asErrorTextLessClass } from '@src/infra/errors/asErrorTextLessClass';
import { asErrorClassText } from '@src/utils/asErrorClassText';
import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

import { asBootFaultFieldNodes } from './asBootFaultFieldNodes';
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
  return firsts.flatMap(({ role, text, error }) => {
    // an error that no one classed is a defect of ours
    const headed =
      error instanceof ConstraintError ? ConstraintError : MalfunctionError;
    return [
      `${headed.emoji} ${headed.name}: ${role} is left out of boot.md`,
      ...asTreeNodeLines({
        nodes: [
          asErrorTextLessClass({ text, headed }),
          ...asBootFaultFieldNodes({ error }),
          {
            text: 'the brain boots without it, in',
            below: all.flatMap((one) =>
              one.role === role && one.text === text ? [one.boot] : [],
            ),
          },
        ],
        indent: '   ',
      }),
    ];
  });
};
