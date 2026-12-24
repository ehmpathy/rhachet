import { ConstraintError } from 'helpful-errors';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { delCloneSayDebugLogsExpired } from './delCloneSayDebugLogsExpired';
import { CLONE_SAY_DEBUG_DIR_REL } from './getCloneSayDebugLogPath';

const at = new Date(2026, 11, 11, 9, 14);

describe('delCloneSayDebugLogsExpired.integration', () => {
  given(
    '[case1] a dir with days across the cutoff and foreign neighbors',
    () => {
      when('[t0] the prune runs with ttl 3', () => {
        const scene = useBeforeAll(async () => {
          const repoPath = genTempDir({ slug: 'sayDebugPrune-mix' });
          const dir = join(repoPath, CLONE_SAY_DEBUG_DIR_REL);
          mkdirSync(dir, { recursive: true });
          const files = [
            'debug.2026-12-11.log', // today
            'debug.2026-12-10.log', // today-1
            'debug.2026-12-09.log', // today-2, the edge
            'debug.2026-12-08.log', // today-3
            'debug.2026-11-28.log', // today-13
            'debug.2026-12-12.log', // future
            'daemon.2026-11-01.log',
            'debug.notes.log',
            'debug.2026-11-01.log.bak',
          ];
          files.map((name) => writeFileSync(join(dir, name), 'x', 'utf8'));
          mkdirSync(join(dir, 'snapshots'));
          mkdirSync(join(dir, 'debug.2026-11-03.log'));
          symlinkSync('/tmp', join(dir, 'debug.2026-11-02.log'));
          const traced: string[] = [];
          const result = delCloneSayDebugLogsExpired(
            { repoPath, at, ttlDays: 3 },
            { traceToStderr: (line) => traced.push(line) },
          );
          const second = delCloneSayDebugLogsExpired(
            { repoPath, at, ttlDays: 3 },
            { traceToStderr: (line) => traced.push(line) },
          );
          return { dir, result, second, traced };
        });

        then('exactly the days past the cutoff are removed', () => {
          expect(
            scene.result.deleted.map((p) => p.split('/').pop()).sort(),
          ).toEqual(['debug.2026-11-28.log', 'debug.2026-12-08.log']);
        });

        then('today, the edge, and a future day stay', () => {
          [
            'debug.2026-12-11.log',
            'debug.2026-12-10.log',
            'debug.2026-12-09.log',
            'debug.2026-12-12.log',
          ].map((name) =>
            expect(existsSync(join(scene.dir, name))).toEqual(true),
          );
        });

        then(
          'neighbors stay: daemon, notes, bak, subdir, dir and symlink named like a log',
          () => {
            const left = readdirSync(scene.dir);
            [
              'daemon.2026-11-01.log',
              'debug.notes.log',
              'debug.2026-11-01.log.bak',
              'snapshots',
              'debug.2026-11-03.log',
              'debug.2026-11-02.log',
            ].map((name) => expect(left).toContain(name));
          },
        );

        then(
          'no trace is written, and a second run removes naught more',
          () => {
            expect(scene.traced).toEqual([]);
            expect(scene.second.deleted).toEqual([]);
          },
        );
      });
    },
  );

  given('[case2] a dir that is not yet made', () => {
    when('[t0] the prune runs', () => {
      const scene = useBeforeAll(async () => {
        const repoPath = genTempDir({ slug: 'sayDebugPrune-absent' });
        const traced: string[] = [];
        const result = delCloneSayDebugLogsExpired(
          { repoPath, at, ttlDays: 3 },
          { traceToStderr: (line) => traced.push(line) },
        );
        return { result, traced };
      });

      then('it deletes naught and traces naught', () => {
        expect(scene.result.deleted).toEqual([]);
        expect(scene.traced).toEqual([]);
      });
    });
  });

  // a peer say prunes the same dir at once: it wins the unlink, ours sees ENOENT, which is done and silent
  given('[case5] a peer that removed the expired file first', () => {
    when('[t0] the unlink finds the file gone', () => {
      const scene = useBeforeAll(async () => {
        const repoPath = genTempDir({ slug: 'sayDebugPrune-race' });
        const dir = join(repoPath, CLONE_SAY_DEBUG_DIR_REL);
        mkdirSync(dir, { recursive: true });
        writeFileSync(join(dir, 'debug.2026-12-07.log'), 'x', 'utf8');
        const traced: string[] = [];
        const result = delCloneSayDebugLogsExpired(
          { repoPath, at, ttlDays: 3 },
          {
            traceToStderr: (line) => traced.push(line),
            unlinkFile: (path) => {
              rmSync(path);
              throw Object.assign(
                new Error(`ENOENT: no such file, unlink '${path}'`),
                {
                  code: 'ENOENT',
                },
              );
            },
          },
        );
        return { dir, result, traced };
      });

      then('it traces naught, and counts no removal of its own', () => {
        expect(scene.traced).toEqual([]);
        expect(scene.result.deleted).toEqual([]);
        expect(existsSync(join(scene.dir, 'debug.2026-12-07.log'))).toEqual(
          false,
        );
      });
    });
  });

  given('[case3] a dir with no write bit', () => {
    when('[t0] the prune meets an expired file', () => {
      const scene = useBeforeAll(async () => {
        if (process.getuid?.() === 0)
          throw new ConstraintError(
            'this clamp needs a non-root uid — root bypasses permission bits',
            { hint: 'run as a non-root user' },
          );
        const repoPath = genTempDir({ slug: 'sayDebugPrune-nowrite' });
        const dir = join(repoPath, CLONE_SAY_DEBUG_DIR_REL);
        mkdirSync(dir, { recursive: true });
        writeFileSync(join(dir, 'debug.2026-12-07.log'), 'x', 'utf8');
        chmodSync(dir, 0o555);
        const traced: string[] = [];
        const result = delCloneSayDebugLogsExpired(
          { repoPath, at, ttlDays: 3 },
          { traceToStderr: (line) => traced.push(line) },
        );
        chmodSync(dir, 0o755);
        return { dir, result, traced };
      });

      then(
        'it does not throw; the file stays; one line names the fault',
        () => {
          expect(scene.result.deleted).toEqual([]);
          expect(existsSync(join(scene.dir, 'debug.2026-12-07.log'))).toEqual(
            true,
          );
          expect(scene.traced).toHaveLength(1);
          expect(scene.traced[0]).toContain('prune skipped a file');
          expect(scene.traced[0]).toContain('EACCES');
          // the temp dir differs per run, so it is masked before the wording is locked
          expect(
            scene.traced[0]!.replace(scene.dir, '<clone-say-dir>'),
          ).toMatchSnapshot();
        },
      );
    });
  });

  given('[case4] a dir with no read bit', () => {
    when('[t0] the prune cannot list the dir', () => {
      const scene = useBeforeAll(async () => {
        if (process.getuid?.() === 0)
          throw new ConstraintError(
            'this clamp needs a non-root uid — root bypasses permission bits',
            { hint: 'run as a non-root user' },
          );
        const repoPath = genTempDir({ slug: 'sayDebugPrune-noread' });
        const dir = join(repoPath, CLONE_SAY_DEBUG_DIR_REL);
        mkdirSync(dir, { recursive: true });
        writeFileSync(join(dir, 'debug.2026-12-07.log'), 'x', 'utf8');
        chmodSync(dir, 0o000);
        const traced: string[] = [];
        const result = delCloneSayDebugLogsExpired(
          { repoPath, at, ttlDays: 3 },
          { traceToStderr: (line) => traced.push(line) },
        );
        chmodSync(dir, 0o755);
        return { dir, result, traced };
      });

      then('it does not throw; the file stays; one line names the dir', () => {
        expect(scene.result.deleted).toEqual([]);
        expect(existsSync(join(scene.dir, 'debug.2026-12-07.log'))).toEqual(
          true,
        );
        expect(scene.traced).toHaveLength(1);
        expect(scene.traced[0]).toContain('prune skipped the dir');
        expect(scene.traced[0]).toContain('EACCES');
        // the temp dir differs per run, so it is masked before the wording is locked
        expect(
          scene.traced[0]!.replace(scene.dir, '<clone-say-dir>'),
        ).toMatchSnapshot();
      });
    });
  });
});
