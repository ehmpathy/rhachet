import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { getAllIntakeCursors } from './getAllIntakeCursors';
import { setIntakeCursor } from './setIntakeCursor';

describe('setIntakeCursor', () => {
  given('[case1] an intake dir not yet made', () => {
    const scene = useBeforeAll(async () => ({
      intakeDir: join(genTempDir({ slug: 'intake-cursor' }), 'intake'),
    }));

    when('[t0] no cursor is set', () => {
      then('there are no cursors', () => {
        expect(getAllIntakeCursors({ intakeDir: scene.intakeDir })).toEqual([]);
      });
    });

    when('[t1] two consumers each set a cursor', () => {
      useBeforeAll(async () => {
        setIntakeCursor({
          intakeDir: scene.intakeDir,
          consumer: 'journalist',
          through: '20261129T060000.000Z-a',
        });
        setIntakeCursor({
          intakeDir: scene.intakeDir,
          consumer: 'inbox',
          through: '20261129T050000.000Z-b',
        });
        return {};
      });

      then('each reads back by its own consumer, in name order', () => {
        expect(getAllIntakeCursors({ intakeDir: scene.intakeDir })).toEqual([
          { consumer: 'inbox', through: '20261129T050000.000Z-b' },
          { consumer: 'journalist', through: '20261129T060000.000Z-a' },
        ]);
      });

      then('no temp file is left beside the cursors', () => {
        expect(readdirSync(scene.intakeDir).sort()).toEqual([
          'cursor.inbox',
          'cursor.journalist',
        ]);
      });
    });

    when('[t2] one consumer moves its cursor', () => {
      useBeforeAll(async () => {
        setIntakeCursor({
          intakeDir: scene.intakeDir,
          consumer: 'journalist',
          through: '20261129T070000.000Z-c',
        });
        return {};
      });

      then("only that consumer's cursor moves", () => {
        expect(getAllIntakeCursors({ intakeDir: scene.intakeDir })).toEqual([
          { consumer: 'inbox', through: '20261129T050000.000Z-b' },
          { consumer: 'journalist', through: '20261129T070000.000Z-c' },
        ]);
      });
    });
  });
});
