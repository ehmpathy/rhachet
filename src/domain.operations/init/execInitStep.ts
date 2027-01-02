import type { InitStepFault } from './InitStepFault';
import { sayInitStepBroke } from './sayInitStepBroke';

/**
 * .what = run one step of an init; where it breaks, say so on stderr, and give that back
 * .why = no fault stops an init (`[i020]`): the clone that could mend it is enrolled by one. so each step after
 *   this one goes on, and the next stop tells what broke
 *
 * .note = the catch is wide on purpose, and hides naught: a fault with a known fix is told with it, any other
 *   whole, with its trace, and both end on the `[args]` echo of this run
 */
export const execInitStep = async (input: {
  step: string;
  args: string[];
  run: () => Promise<unknown>;
}): Promise<InitStepFault[]> => {
  try {
    await input.run();
    return [];
  } catch (caught) {
    const error = caught instanceof Error ? caught : new Error(String(caught));
    const fault = { step: input.step, error };
    sayInitStepBroke({ fault, args: input.args });
    return [fault];
  }
};
