import { ConstraintError, MalfunctionError } from 'helpful-errors';

import { asErrorClassText } from '@src/utils/asErrorClassText';
import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

import { asHookFaultFieldLines } from './hooks/asHookFaultFieldLines';
import type { InitStepFault } from './InitStepFault';

/**
 * .what = one step that broke, told on stderr
 * .why = the init goes on without it, so whoever ran it has to hear what it went on without, and the fix
 */
export const sayInitStepBroke = (input: { fault: InitStepFault }): void => {
  const { step, error } = input.fault;
  if (error instanceof ConstraintError) {
    console.error(asErrorClassText({ error }));
    for (const line of asTreeNodeLines({
      nodes: [
        `init went on without ${step}`,
        ...asHookFaultFieldLines({ error }),
      ],
      indent: '   ',
    }))
      console.error(line);
    return;
  }
  console.error(
    new MalfunctionError(
      `${step} could not be brought in step, and init went on without`,
      { cause: error, hint: 'run rhx init again; if it recurs, report it' },
    ),
  );
};
