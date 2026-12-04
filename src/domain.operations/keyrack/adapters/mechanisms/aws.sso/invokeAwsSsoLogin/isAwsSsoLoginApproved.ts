import { isAwsSsoLoginSuccess } from './isAwsSsoLoginSuccess';

/**
 * .what = decide whether the login a call watched was approved
 * .why = a poller this call spawned reports its outcome by its exit code; a peer's poller, whose
 *        exit code this call never sees, reports it by the success line in its log
 */
export const isAwsSsoLoginApproved = (input: {
  isSpawnedHere: boolean;
  exitCode: number | null;
  output: string;
}): boolean =>
  input.isSpawnedHere
    ? input.exitCode === 0
    : isAwsSsoLoginSuccess({ output: input.output });
