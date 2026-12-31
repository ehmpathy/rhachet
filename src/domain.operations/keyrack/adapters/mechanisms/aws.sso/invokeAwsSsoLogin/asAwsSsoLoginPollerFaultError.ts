import { MalfunctionError } from 'helpful-errors';

import { asAwsSsoLoginArgv } from './asAwsSsoLoginArgv';

/**
 * .what = cast a fault the aws cli poller raised after it spawned into the error a human reads
 * .why = such a fault (a failed signal, an abort, an fd fault on a long watch) is the system's,
 *        never an approval; the human still needs the next move, so the hint names the retry and
 *        the bare aws cli login that shows the fault in full if it recurs
 */
export const asAwsSsoLoginPollerFaultError = (input: {
  profileName: string;
  flow: 'browser' | 'device-code';
  fault: Error;
  output: string;
}) => {
  const argv = asAwsSsoLoginArgv({
    profileName: input.profileName,
    flow: input.flow,
  });
  return new MalfunctionError('the aws cli poller faulted after it spawned', {
    profileName: input.profileName,
    reason: input.fault.message,
    cause: input.fault,
    output: input.output,
    hint: `retry the keyrack command; if it recurs, run the login by hand to see the fault: aws ${argv.join(' ')}`,
  });
};
