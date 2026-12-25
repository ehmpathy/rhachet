import { sayClone } from '@src/domain.operations/clone/socket/sayClone';

/**
 * .what = dispatch one message over a clone's socket; on a reach fault, capture it, then
 *   rethrow the fault unchanged
 * .why = a reach fault (`wedged`, `exited-mid-dispatch`) skips every verdict below the
 *   dispatch, so without a capture here the one class that blocks a reliable say would
 *   leave no instrument
 *
 * .note = the error is rethrown byte for byte, so the exit code, the stderr text, and the
 *   machine channel are untouched; the catch adds only the capture. the capture is
 *   injected, and the writer it calls never throws
 */
export const sayCloneOrCaptureFault = async (
  input: { socketPath: string; message: string; force: boolean },
  context: { captureFault: (input: { error: unknown }) => void },
): Promise<Awaited<ReturnType<typeof sayClone>>> => {
  try {
    return await sayClone(input);
  } catch (error) {
    context.captureFault({ error });
    throw error;
  }
};
