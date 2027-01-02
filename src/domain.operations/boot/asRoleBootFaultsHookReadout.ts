import { ConstraintError } from 'helpful-errors';

import { asHookFaultFieldLines } from '@src/domain.operations/init/hooks/asHookFaultFieldLines';
import { asErrorHeadline } from '@src/infra/errors/asErrorHeadline';
import { asErrorTextLessClass } from '@src/infra/errors/asErrorTextLessClass';
import { asCountText } from '@src/utils/asCountText';
import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

import type { RoleBootSkipped } from './BrainDirBootRender';

/**
 * .what = the onStop hook's refusal for each role of this repo that no boot has
 * .why = whoever stops here can mend it, and would else never hear that a role of theirs says naught
 */
export const asRoleBootFaultsHookReadout = (input: {
  invocation: string;
  faults: RoleBootSkipped[];
}): string[] => [
  `🧢 ${input.invocation}`,
  ...asTreeNodeLines({
    nodes: [
      {
        text: `${ConstraintError.emoji} ${ConstraintError.name}: ${asCountText({ count: input.faults.length, of: 'role' })} of this repo left out of each boot, held at the first stop of each turn until cured`,
        below: asFaultsSortedByRole({ faults: input.faults }).flatMap(
          ({ ref, error }) => [
            {
              text: `${ref.repo}/${ref.role}`,
              below: [
                asErrorTextLessClass({
                  text: asErrorHeadline({ error }),
                  headed: ConstraintError,
                }),
                ...asHookFaultFieldLines({ error }),
              ],
            },
          ],
        ),
      },
      'solve = mend each, then run rhx init',
    ],
    indent: '   ',
  }),
  '',
];

/** by role, so the stop reads the same on each host, whatever order its faults were found in */
const asFaultsSortedByRole = (input: {
  faults: RoleBootSkipped[];
}): RoleBootSkipped[] =>
  [...input.faults].sort((a, b) =>
    `${a.ref.repo}/${a.ref.role}`.localeCompare(`${b.ref.repo}/${b.ref.role}`),
  );
