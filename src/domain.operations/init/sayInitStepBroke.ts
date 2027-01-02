import { ConstraintError, MalfunctionError } from 'helpful-errors';

import { asCliArgsEchoLine } from '@src/contract/cli/asCliArgsEchoLine';
import { asErrorClassText } from '@src/utils/asErrorClassText';
import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

import { asHookFaultFieldLines } from './hooks/asHookFaultFieldLines';
import type { InitStepFault } from './InitStepFault';

/**
 * .what = one step that broke, told on stderr
 * .why = the init goes on without it, so whoever ran it has to hear what it went on without, and the fix.
 *   the `[args]` echo closes it, as it closes a refusal (`rule.require.refusals-carry-context`): a line read
 *   from a log or a paste names how to run it again
 */
export const sayInitStepBroke = (input: {
  fault: InitStepFault;
  args: string[];
}): void => {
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
  }
  if (!(error instanceof ConstraintError))
    console.error(
      new MalfunctionError(
        `${step} could not be brought in step, and init went on without`,
        { cause: error, hint: 'run rhx init again; if it recurs, report it' },
      ),
    );
  console.error('');
  console.error(asCliArgsEchoLine({ args: input.args }));
  console.error('');
};
