import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getAllCloneExchangeIntakeRecords } from './getAllCloneExchangeIntakeRecords';
import { setCloneExchangeIntakeCapture } from './setCloneExchangeIntakeCapture';

/**
 * .what = the head of a transcript the brain cli itself wrote, with each id and path made generic
 * .why = the parser reads an external contract, the brain cli's `.jsonl`, and a line the repo authored
 *   proves only the repo's belief about it. these lines are the shape the brain cli emitted: session
 *   metadata lines, a hook attachment, file-history snapshots, and one human turn typed at the prompt
 */
const REAL_TRANSCRIPT = join(
  __dirname,
  '../../../../.test/assets/clone-transcript.real.sample.jsonl',
);

/**
 * .what = the turn times the sample carries as tokens
 * .why = a tracked data file may carry no clock time (a repo guard refuses it), so the sample names
 *   each time by a token and this code, which may carry time, fills each token before the capture reads it
 */
const CLOCKS = {
  '@clock-snapshot-1@': '2026-12-05T13:05:24.131Z',
  '@clock-attachment@': '2026-12-05T13:05:24.252Z',
  '@clock-snapshot-2@': '2026-12-05T13:05:24.340Z',
  '@clock-turn@': '2026-12-05T13:05:24.290Z',
};

const asSampleWithClocks = (): string =>
  Object.entries(CLOCKS).reduce(
    (sample, [token, clock]) => sample.split(token).join(clock),
    readFileSync(REAL_TRANSCRIPT, 'utf8'),
  );

describe('setCloneExchangeIntakeCapture over a transcript the brain cli wrote', () => {
  given(
    '[case1] the head of a real transcript, with ten lines and one human turn',
    () => {
      const scene = useBeforeAll(async () => {
        const repoPath = genTempDir({ slug: 'intake-real-transcript' });
        const cloneDir = join(repoPath, 'clone');
        mkdirSync(join(cloneDir, 'history'), { recursive: true });
        writeFileSync(
          join(cloneDir, 'history', 't1.jsonl'),
          asSampleWithClocks(),
        );
        return { cloneDir, intakeDir: join(cloneDir, '.intake') };
      });

      when('[t0] the capture reads it', () => {
        const result = useBeforeAll(async () =>
          setCloneExchangeIntakeCapture({ cloneDir: scene.cloneDir }),
        );

        then(
          'only the typed turn is kept, and every other line is dropped',
          () => {
            expect(result.kept).toEqual(1);
            const records = getAllCloneExchangeIntakeRecords({
              intakeDir: scene.intakeDir,
            });
            expect(records.flatMap((record) => [record.text])).toEqual([
              'hi, please drive',
            ]);
          },
        );

        then(
          'the record carries the session and the turn time the brain cli wrote',
          () => {
            const [record] = getAllCloneExchangeIntakeRecords({
              intakeDir: scene.intakeDir,
            });
            expect(record?.session).toEqual(
              '22222222-2222-4222-8222-222222222222',
            );
            expect(record?.at).toEqual(CLOCKS['@clock-turn@']);
          },
        );
      });
    },
  );
});
