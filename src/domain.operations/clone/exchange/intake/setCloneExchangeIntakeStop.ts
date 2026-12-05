import { isRepoMutexHeldError } from '@src/infra/lock/asRepoMutexHeldError';

import { join } from 'node:path';
import { asCloneExchangeIntakeFaultCause } from './asCloneExchangeIntakeFaultCause';
import { asCloneExchangeIntakeLinesOfOutcomeFailed } from './asCloneExchangeIntakeLinesOfOutcomeFailed';
import { asCloneExchangeIntakeLinesOfPeerSkip } from './asCloneExchangeIntakeLinesOfPeerSkip';
import { asCloneExchangeIntakeLinesOfReseed } from './asCloneExchangeIntakeLinesOfReseed';
import { getAllCloneExchangeIntakeConsumersOfManifest } from './getAllCloneExchangeIntakeConsumersOfManifest';
import { getAllCloneExchangeIntakeRecords } from './getAllCloneExchangeIntakeRecords';
import { getAllCloneExchangeIntakeRecordsPastCursor } from './getAllCloneExchangeIntakeRecordsPastCursor';
import { getOneCloneExchangeIntakeCaptureOutcome } from './getOneCloneExchangeIntakeCaptureOutcome';
import { getOneCloneExchangeIntakeCursorRead } from './getOneCloneExchangeIntakeCursorRead';
import { getOneCloneExchangeIntakeRecordLast } from './getOneCloneExchangeIntakeRecordLast';
import { setCloneExchangeIntakeBehind } from './setCloneExchangeIntakeBehind';
import { setCloneExchangeIntakeConsumerRun } from './setCloneExchangeIntakeConsumerRun';
import { setCloneExchangeIntakeCursorUnderLock } from './setCloneExchangeIntakeCursorUnderLock';

/** how long a second capture of one clone waits for the first, before it skips */
const WAIT_FOR_PEER_MS = 2_000;

/**
 * .what = the intake's work at one Stop: capture the human turns, then run each consumer behind its cursor
 * .why = the dispatcher's one call into the intake; it returns the stderr lines the stop owes, and the
 *   `.behind` file that tells the next stop's fast path a consumer still owes work
 *
 * .note = one stop at a time per clone, under the repo mutex keyed on the intake dir; a second waits
 *   `WAIT_FOR_PEER_MS`, then skips with one line
 * .note = a consumer never blocks a stop: a failure or a timeout is a line, never a throw
 * .note = a capture fault is a line too; the stop runs on
 */
export const setCloneExchangeIntakeStop = async (input: {
  repoPath: string;
  cloneDir: string;
  manifestPath: string;
}): Promise<{ lines: string[] }> => {
  const intakeDir = join(input.cloneDir, '.intake');
  const { withRepoMutex } = await import('@src/infra/lock/withRepoMutex');

  try {
    return await withRepoMutex(
      {
        repoPath: input.repoPath,
        path: intakeDir,
        waitMs: WAIT_FOR_PEER_MS,
      },
      async () => {
        // capture the human turns
        const { captured, cause: causeOfCapture } =
          getOneCloneExchangeIntakeCaptureOutcome({
            cloneDir: input.cloneDir,
          });

        // each consumer behind its cursor
        const recordsKept = getAllCloneExchangeIntakeRecords({ intakeDir });
        // .note = deliberate mutation: consumers run one after the next, and each outcome joins the list
        const outcomes: Array<{
          consumer: ReturnType<
            typeof getAllCloneExchangeIntakeConsumersOfManifest
          >[number];
          handed: number;
          status: 'absorbed' | 'failed' | 'timeout';
          code: number | null;
          cause: string | null;
          stderr: string;
        }> = [];
        for (const consumer of getAllCloneExchangeIntakeConsumersOfManifest({
          manifestPath: input.manifestPath,
        })) {
          // one consumer's fault is its own outcome: the consumers after it still run
          const cursorRead = getOneCloneExchangeIntakeCursorRead({
            intakeDir,
            consumer: consumer.slug,
          });
          if (cursorRead.cause !== null) {
            outcomes.push({
              consumer,
              handed: 0,
              status: 'failed',
              code: null,
              cause: cursorRead.cause,
              stderr: '',
            });
            continue;
          }
          const records = getAllCloneExchangeIntakeRecordsPastCursor({
            records: recordsKept,
            cursor: cursorRead.through,
          });
          if (!records.length) continue;

          try {
            const run = await setCloneExchangeIntakeConsumerRun({
              repoPath: input.repoPath,
              intakeDir,
              consumer,
              records,
            });

            // exit 0 is the absorb: move the cursor through the last record handed, so a record that
            // lands mid-run is not skipped
            if (run.status === 'absorbed')
              await setCloneExchangeIntakeCursorUnderLock({
                repoPath: input.repoPath,
                intakeDir,
                consumer: consumer.slug,
                through: getOneCloneExchangeIntakeRecordLast({ records })!.id,
                getRecords: () => recordsKept,
                isBackwardTolerated: true,
              });
            outcomes.push({ consumer, handed: records.length, ...run });
          } catch (error) {
            const cause = asCloneExchangeIntakeFaultCause({ error });
            if (cause === null) throw error;
            outcomes.push({
              consumer,
              handed: records.length,
              status: 'failed',
              code: null,
              cause,
              stderr: '',
            });
          }
        }
        const outcomesFailed = outcomes.filter(
          (outcome) => outcome.status !== 'absorbed',
        );

        // the `.behind` file the next stop's fast path reads: a consumer owes a retry, or the capture
        // stopped at its bound with more bytes to read
        setCloneExchangeIntakeBehind({
          intakeDir,
          isBehind: outcomesFailed.length > 0 || captured.isMore,
        });

        return {
          lines: [
            ...(causeOfCapture === null
              ? []
              : [
                  '🪝 hooks.dispatch · Stop · intake capture faulted',
                  `   ├─ cause = ${causeOfCapture}`,
                  '   └─ fix = the next stop retries the capture; the consumers ran on the records already kept',
                ]),
            ...asCloneExchangeIntakeLinesOfReseed({
              reseeded: captured.reseeded,
            }),
            ...outcomesFailed.flatMap((outcome) =>
              asCloneExchangeIntakeLinesOfOutcomeFailed({ outcome }),
            ),
          ],
        };
      },
    );
  } catch (error) {
    // a peer stop of this clone owns the intake: skip, never block
    if (isRepoMutexHeldError({ error }))
      return { lines: asCloneExchangeIntakeLinesOfPeerSkip() };
    throw error;
  }
};
