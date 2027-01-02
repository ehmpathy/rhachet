import { MalfunctionError } from 'helpful-errors';
import { sleep } from 'iso-time';
import { genTempDir, getError, given, then, when } from 'test-fns';

import { withFileLock } from '@src/infra/lock/withFileLock';
import { withFileLockIfFree } from '@src/infra/lock/withFileLockIfFree';

import { type ChildProcess, spawn } from 'node:child_process';
import { once } from 'node:events';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const genLockPath = (slug: string): string =>
  join(genTempDir({ slug }), 'locks', 'one');

/** another process of ours that takes the lock, says so, and has it till it is ended */
const spawnOwner = async (input: { path: string }): Promise<ChildProcess> => {
  const program = [
    `const { withFileLock } = require(${JSON.stringify(join(__dirname, 'withFileLock'))});`,
    `withFileLock({ path: ${JSON.stringify(input.path)}, wait: 'PT5S' }, async () => {`,
    `  process.stdout.write('ours');`,
    `  await new Promise(() => setInterval(() => {}, 1000));`,
    `});`,
  ].join('\n');
  const child = spawn(process.execPath, ['-r', 'tsx/cjs', '-e', program], {
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await once(child.stdout, 'data');
  return child;
};

describe('withFileLock', () => {
  given('[case1] a count in a file that forty change at once', () => {
    when('[t0] each reads it, waits, and writes one more', () => {
      then('none of the forty is lost', async () => {
        const path = genLockPath('file-lock-c1');
        const count = join(genTempDir({ slug: 'file-lock-c1-data' }), 'count');
        writeFileSync(count, '0');
        const all = await Promise.all(
          Array.from({ length: 40 }, (_, at) =>
            withFileLock({ path, wait: 'PT60S' }, async () => {
              const before = Number(readFileSync(count, 'utf8'));
              await sleep({ milliseconds: 2 });
              writeFileSync(count, String(before + 1));
              return at;
            }),
          ),
        );
        expect(all).toEqual(Array.from({ length: 40 }, (_, at) => at));
        expect(readFileSync(count, 'utf8')).toEqual('40');
      });
    });
  });

  given('[case2] a peer process that has the lock', () => {
    when('[t0] the wait is over, and it has it still', () => {
      then(
        'a MalfunctionError names the lock, and no work is done',
        async () => {
          const path = genLockPath('file-lock-c2');
          const owner = await spawnOwner({ path });
          const done: string[] = [];
          const error = await getError(
            withFileLock({ path, wait: 'PT0.3S' }, async () => {
              done.push('work');
            }),
          );
          owner.kill('SIGKILL');
          expect(error).toBeInstanceOf(MalfunctionError);
          expect(error.message).toContain(path);
          expect(done).toEqual([]);
        },
      );
    });

    when('[t1] one only tries', () => {
      then('it is told of that peer at once, and goes on', async () => {
        const path = genLockPath('file-lock-c2t1');
        const owner = await spawnOwner({ path });
        const done: string[] = [];
        const result = await withFileLockIfFree({ path }, async () => {
          done.push('work');
        });
        owner.kill('SIGKILL');
        expect(result).toEqual({ lock: 'peer' });
        expect(done).toEqual([]);
      });
    });

    when('[t2] it is ended by kill -9', () => {
      then('the lock is free, with no one to sweep it', async () => {
        const path = genLockPath('file-lock-c2t2');
        const owner = await spawnOwner({ path });
        owner.kill('SIGKILL');
        const output = await withFileLock(
          { path, wait: 'PT5S' },
          async () => 'mine',
        );
        expect(output).toEqual('mine');
      });
    });
  });

  given('[case3] a lock that is free', () => {
    when('[t0] one only tries', () => {
      then('its work is done, and the lock is free after', async () => {
        const path = genLockPath('file-lock-c3');
        for (const word of ['first', 'second'])
          expect(await withFileLockIfFree({ path }, async () => word)).toEqual({
            lock: 'ours',
            output: word,
          });
      });
    });

    when('[t1] the work itself fails', () => {
      then('its own error comes out, and the lock is free after', async () => {
        const path = genLockPath('file-lock-c3t1');
        const error = await getError(
          withFileLock({ path, wait: 'PT1S' }, async () => {
            throw new MalfunctionError('the work', { path });
          }),
        );
        expect(error).toBeInstanceOf(MalfunctionError);
        expect(error.message).toContain('the work');
        expect(await withFileLockIfFree({ path }, async () => 'mine')).toEqual({
          lock: 'ours',
          output: 'mine',
        });
      });
    });

    when('[t2] what is in the file is not ours', () => {
      then('the lock changes none of it', async () => {
        const path = genLockPath('file-lock-c3t2');
        await withFileLock({ path, wait: 'PT1S' }, async () => {});
        appendFileSync(path, 'kept');
        await withFileLock({ path, wait: 'PT1S' }, async () => {});
        expect(readFileSync(path, 'utf8')).toEqual('kept');
      });
    });
  });
});
