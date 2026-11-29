import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import {
  appendFileSync,
  existsSync,
  readdirSync,
  readFileSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { genIntakeCapture } from './genIntakeCapture';

const MARKS = { drop: ['📞 text from'], doubt: [] };
const NOW_MS = Date.parse('2026-11-29T07:00:00.000Z');

/**
 * .what = one claude user record line of a typed turn
 */
const asTypedLine = (input: { text: string; at: string }): string =>
  `${JSON.stringify({ type: 'user', timestamp: input.at, message: { role: 'user', content: input.text } })}\n`;

/**
 * .what = every entry line of every day file of an intake dir
 */
const getAllEntryLines = (input: { intakeDir: string }): string[] =>
  readdirSync(input.intakeDir)
    .filter((name) => name.endsWith('.jsonl'))
    .flatMap((name) =>
      readFileSync(join(input.intakeDir, name), 'utf-8')
        .split('\n')
        .filter(Boolean),
    );

/**
 * .what = a fresh dir with a transcript path and an intake dir
 */
const genScene = () => {
  const dir = genTempDir({ slug: 'intake-capture' });
  return {
    transcriptPath: join(dir, 'session.jsonl'),
    intakeDir: join(dir, 'intake'),
  };
};

describe('genIntakeCapture', () => {
  given('[case1] a transcript whose last line is still in flight', () => {
    const scene = useBeforeAll(async () => {
      const paths = genScene();
      writeFileSync(
        paths.transcriptPath,
        `${asTypedLine({ text: 'first', at: '2026-11-29T06:00:00.000Z' })}{"type":"user","timest`,
      );
      return paths;
    });

    when('[t0] the Stop captures', () => {
      const outcome = useBeforeAll(async () =>
        genIntakeCapture({ ...scene, marks: MARKS, nowMs: NOW_MS }),
      );

      then(
        'it keeps the whole line, and leaves the partial one for the next Stop',
        () => {
          expect(outcome).toEqual({
            kept: 1,
            doubtful: 0,
            dropped: 0,
            isLocked: false,
          });
          expect(getAllEntryLines({ intakeDir: scene.intakeDir })).toHaveLength(
            1,
          );
        },
      );
    });

    when('[t1] the line completes, then the Stop captures', () => {
      const outcome = useBeforeAll(async () => {
        appendFileSync(
          scene.transcriptPath,
          `amp":"2026-11-29T06:01:00.000Z","message":{"content":"second"}}\n`,
        );
        return genIntakeCapture({ ...scene, marks: MARKS, nowMs: NOW_MS });
      });

      then('the completed line is kept once', () => {
        expect(outcome.kept).toEqual(1);
        const texts = getAllEntryLines({ intakeDir: scene.intakeDir }).map(
          (line) => JSON.parse(line).text,
        );
        expect(texts).toEqual(['first', 'second']);
      });
    });
  });

  given('[case2] a transcript cut shorter than its offset', () => {
    const scene = useBeforeAll(async () => {
      const paths = genScene();
      writeFileSync(
        paths.transcriptPath,
        [
          asTypedLine({ text: 'kept once', at: '2026-11-29T06:00:00.000Z' }),
          asTypedLine({ text: 'cut later', at: '2026-11-29T06:01:00.000Z' }),
        ].join(''),
      );
      genIntakeCapture({ ...paths, marks: MARKS, nowMs: NOW_MS });
      return paths;
    });

    when(
      '[t0] the transcript is rewritten to its first line, then the Stop captures',
      () => {
        const outcome = useBeforeAll(async () => {
          writeFileSync(
            scene.transcriptPath,
            asTypedLine({ text: 'kept once', at: '2026-11-29T06:00:00.000Z' }),
          );
          return genIntakeCapture({ ...scene, marks: MARKS, nowMs: NOW_MS });
        });

        then(
          'it reads again from byte 0, and the id dedupe appends no duplicate',
          () => {
            expect(outcome.kept).toEqual(0);
            expect(
              getAllEntryLines({ intakeDir: scene.intakeDir }),
            ).toHaveLength(2);
          },
        );
      },
    );
  });

  given(
    '[case3] a live lock from another capture of the same transcript',
    () => {
      const scene = useBeforeAll(async () => {
        const paths = genScene();
        writeFileSync(
          paths.transcriptPath,
          asTypedLine({ text: 'one', at: '2026-11-29T06:00:00.000Z' }),
        );
        genIntakeCapture({ ...paths, marks: MARKS, nowMs: NOW_MS });
        appendFileSync(
          paths.transcriptPath,
          asTypedLine({ text: 'two', at: '2026-11-29T06:02:00.000Z' }),
        );
        const lockName = readdirSync(paths.intakeDir)
          .find((name) => name.startsWith('offset.'))!
          .replace('offset.', 'lock.');
        const lockPath = join(paths.intakeDir, lockName);
        writeFileSync(lockPath, '');
        return { ...paths, lockPath };
      });

      when('[t0] the Stop captures while the lock is fresh', () => {
        const outcome = useBeforeAll(async () =>
          genIntakeCapture({
            transcriptPath: scene.transcriptPath,
            intakeDir: scene.intakeDir,
            marks: MARKS,
            nowMs: Date.now(),
          }),
        );

        then(
          'it reads naught, reports the lock, and leaves the lock in place',
          () => {
            expect(outcome).toEqual({
              kept: 0,
              doubtful: 0,
              dropped: 0,
              isLocked: true,
            });
            expect(existsSync(scene.lockPath)).toBe(true);
            expect(
              getAllEntryLines({ intakeDir: scene.intakeDir }),
            ).toHaveLength(1);
          },
        );
      });

      when(
        '[t1] the lock is older than a minute, then the Stop captures',
        () => {
          const outcome = useBeforeAll(async () => {
            const old = new Date(Date.now() - 120_000);
            utimesSync(scene.lockPath, old, old);
            return genIntakeCapture({
              transcriptPath: scene.transcriptPath,
              intakeDir: scene.intakeDir,
              marks: MARKS,
              nowMs: Date.now(),
            });
          });

          then(
            'it takes over the stale lock, catches up, and frees the lock',
            () => {
              expect(outcome.isLocked).toBe(false);
              expect(outcome.kept).toEqual(1);
              expect(existsSync(scene.lockPath)).toBe(false);
            },
          );
        },
      );
    },
  );

  given('[case4] a transcript path that does not exist', () => {
    then('the capture reads naught and writes no intake dir', () => {
      const paths = genScene();
      expect(
        genIntakeCapture({ ...paths, marks: MARKS, nowMs: NOW_MS }),
      ).toEqual({
        kept: 0,
        doubtful: 0,
        dropped: 0,
        isLocked: false,
      });
      expect(existsSync(paths.intakeDir)).toBe(false);
    });
  });
});
