import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getAllIntakeCursors } from './getAllIntakeCursors';
import { setIntakeCursor } from './setIntakeCursor';

const IDS = ['0001-a', '0002-b', '0003-c'];

/**
 * .what = an intake dir with one day file of three entries
 */
const genIntakeOfEntries = (): { intakeDir: string } => {
  const intakeDir = join(genTempDir({ slug: 'intake-cursor' }), 'intake');
  mkdirSync(intakeDir, { recursive: true });
  writeFileSync(
    join(intakeDir, '2026-11-29.jsonl'),
    IDS.flatMap((id, index) => [
      `${JSON.stringify({ id, at: '2026-11-29T06:00:00.000Z', text: `turn ${index}`, transcript: '/t.jsonl', byte: index })}\n`,
    ]).join(''),
  );
  return { intakeDir };
};

describe('setIntakeCursor', () => {
  given('[case1] an intake of three entries', () => {
    const scene = useBeforeAll(async () => genIntakeOfEntries());

    when('[t0] no cursor is set', () => {
      then('there are no cursors', () => {
        expect(getAllIntakeCursors({ intakeDir: scene.intakeDir })).toEqual([]);
      });
    });

    when('[t1] two consumers each ack an entry', () => {
      const outcomes = useBeforeAll(async () => ({
        journalist: setIntakeCursor({
          intakeDir: scene.intakeDir,
          consumer: 'journalist',
          through: '0002-b',
        }),
        inbox: setIntakeCursor({
          intakeDir: scene.intakeDir,
          consumer: 'inbox',
          through: '0001-a',
        }),
      }));

      then('each moves from no cursor', () => {
        expect(outcomes.journalist).toEqual({ kind: 'moved', from: null });
        expect(outcomes.inbox).toEqual({ kind: 'moved', from: null });
      });

      then('each reads back by its own consumer, in name order', () => {
        expect(getAllIntakeCursors({ intakeDir: scene.intakeDir })).toEqual([
          { consumer: 'inbox', through: '0001-a' },
          { consumer: 'journalist', through: '0002-b' },
        ]);
      });

      then('no temp file is left beside the cursors', () => {
        expect(
          readdirSync(scene.intakeDir)
            .filter((name) => name.startsWith('cursor.'))
            .sort(),
        ).toEqual(['cursor.inbox', 'cursor.journalist']);
      });
    });

    when('[t2] one consumer acks an entry behind its cursor', () => {
      const outcome = useBeforeAll(async () => ({
        found: setIntakeCursor({
          intakeDir: scene.intakeDir,
          consumer: 'journalist',
          through: '0001-a',
        }),
      }));

      then('the cursor never goes back', () => {
        expect(outcome.found).toEqual({ kind: 'unmoved', from: '0002-b' });
        expect(
          getAllIntakeCursors({ intakeDir: scene.intakeDir }).find(
            (one) => one.consumer === 'journalist',
          )?.through,
        ).toEqual('0002-b');
      });
    });

    when('[t3] one consumer moves its cursor forward', () => {
      const outcome = useBeforeAll(async () => ({
        found: setIntakeCursor({
          intakeDir: scene.intakeDir,
          consumer: 'journalist',
          through: '0003-c',
        }),
      }));

      then("only that consumer's cursor moves", () => {
        expect(outcome.found).toEqual({ kind: 'moved', from: '0002-b' });
        expect(getAllIntakeCursors({ intakeDir: scene.intakeDir })).toEqual([
          { consumer: 'inbox', through: '0001-a' },
          { consumer: 'journalist', through: '0003-c' },
        ]);
      });
    });

    when('[t4] a consumer acks an id the intake has no entry of', () => {
      const outcome = useBeforeAll(async () => ({
        found: setIntakeCursor({
          intakeDir: scene.intakeDir,
          consumer: 'scribe',
          through: '0009-z',
        }),
      }));

      then('it is refused, and no cursor is written', () => {
        expect(outcome.found).toEqual({ kind: 'refused', reason: 'no-entry' });
        expect(existsSync(join(scene.intakeDir, 'cursor.scribe'))).toBe(false);
      });
    });
  });
});
