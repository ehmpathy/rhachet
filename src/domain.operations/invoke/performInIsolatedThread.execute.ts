import type { ProcedureInput } from 'as-procedure';
import { ConstraintError } from 'helpful-errors';
import {
  deSerialBase64,
  deSerialJSON,
  isSerialBase64,
  isSerialJSON,
} from 'serde-fns';

import type { InvokeOpts } from '@src/domain.objects/InvokeOpts';

import { performInCurrentThreadForActor } from './performInCurrentThreadForActor';

/**
 * .what = executes the performance of a skill within a currently isolated thread
 * .why = one attempt runs as one process, so its side effects are its own
 */
export const executePerformInIsolatedThread = async (input: {
  opts: InvokeOpts<{
    config: string;
    role: string;
    skill: string;
    brain?: string;
    output?: string;
  }>;
}): Promise<void> => {
  await performInCurrentThreadForActor({ opts: input.opts });
};

/**
 * .what = subthread entrypoint
 * .why =
 *   - when this module is executed directly, automatically execute the attempt
 * .how =
 *   - is main import, run the executor with `workerData`, exit 0/1
 */
if (require.main === module)
  (async () => {
    // decode the payload from env
    const payloadEnvVar: string =
      process.env.RHACHET_INVOKE_OPTS_PAYLOAD ??
      ConstraintError.throw('RHACHET_INVOKE_OPTS_PAYLOAD was not defined');
    const payloadDecoded = deSerialJSON<
      ProcedureInput<typeof executePerformInIsolatedThread>
    >(
      isSerialJSON.assure(deSerialBase64(isSerialBase64.assure(payloadEnvVar))),
    );
    if (!payloadDecoded.opts)
      // basic runtime validation
      throw new ConstraintError('did not find .opts on payload decoded', {
        payloadDecoded,
      });

    // execute against that payload
    await executePerformInIsolatedThread(payloadDecoded);
  })()
    .then(() => {
      process.exit(0);
    })
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
