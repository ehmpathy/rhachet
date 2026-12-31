import { ConstraintError, MalfunctionError } from 'helpful-errors';

import { asHookFaultFieldLines } from '@src/domain.operations/init/hooks/asHookFaultFieldLines';
import { asErrorClassText } from '@src/utils/asErrorClassText';
import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

/**
 * .what = a step of an init that broke, and why
 */
export interface InitStepFault {
  step: string;
  error: Error;
}

/**
 * .what = run one step of an init; where it breaks, say so on stderr, and give that back
 * .why = no fault stops an init (`[i020]`): the clone that could mend it is enrolled by one. so each step after
 *   this one goes on, and the next stop tells what broke
 *
 * .note = the catch is wide on purpose, and hides naught: a fault with a known fix is told with it, any other
 *   whole, with its trace
 */
export const execInitStep = async (input: {
  step: string;
  run: () => Promise<unknown>;
}): Promise<InitStepFault[]> => {
  try {
    await input.run();
    return [];
  } catch (caught) {
    const error = caught instanceof Error ? caught : new Error(String(caught));
    const fault = { step: input.step, error };
    sayInitStepBroke({ fault });
    return [fault];
  }
};

/**
 * .what = one step that broke, told on stderr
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
