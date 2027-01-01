import { genTempDir, given, then, when } from 'test-fns';

import { genFileDurableDraft } from '@src/infra/filesystem/genFileDurableDraft';
import { setFileDurable } from '@src/infra/filesystem/setFileDurable';

import { spawnSync } from 'node:child_process';
import fs, { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';

/**
 * .what = which calls were made, in their order, each still done for real
 *
 * .mock = node:fs `openSync`, `fsyncSync`, `linkSync`, `renameSync`, each a spy that does the real call
 * .why = the order of a sync and a link is the whole of what makes a write durable, and only a crash of the
 *   box can show it on a disk: no read of a disk after the fact tells a synced file from one that was not
 * .real = each case below reads the real disk as well, and `[case4]` runs the real write under a real limit
 */
const getCallsSeen = (logic: () => void): string[] => {
  const seen: string[] = [];
  const nameByFd: Record<number, string> = {};
  const real = {
    openSync: fs.openSync,
    fsyncSync: fs.fsyncSync,
    linkSync: fs.linkSync,
    renameSync: fs.renameSync,
  };
  const nameOf = (path: unknown): string =>
    String(path).endsWith('.tmp') ? 'draft' : basename(String(path));
  const spies = [
    jest.spyOn(fs, 'openSync').mockImplementation((path, ...rest) => {
      const fd = real.openSync(path, ...rest);
      nameByFd[fd] = nameOf(path);
      return fd;
    }),
    jest.spyOn(fs, 'fsyncSync').mockImplementation((fd) => {
      seen.push(`sync ${nameByFd[fd]}`);
      real.fsyncSync(fd);
    }),
    jest.spyOn(fs, 'linkSync').mockImplementation((from, into) => {
      seen.push(`link ${nameOf(from)} ${nameOf(into)}`);
      real.linkSync(from, into);
    }),
    jest.spyOn(fs, 'renameSync').mockImplementation((from, into) => {
      seen.push(`rename ${nameOf(from)} ${nameOf(into)}`);
      real.renameSync(from, into);
    }),
  ];
  try {
    logic();
  } finally {
    for (const spy of spies) spy.mockRestore();
  }
  return seen;
};

describe('setFileDurable', () => {
  given('[case1] no file by that name', () => {
    when('[t0] one is written, in a dir that is new too', () => {
      then('each part is synced before the next names it', () => {
        const dir = genTempDir({ slug: 'durable-c1' });
        const path = join(dir, 'above', 'events', 'one.json');
        const seen = getCallsSeen(() =>
          expect(
            setFileDurable(
              { path, content: 'kept', atPeer: 'refuse' },
              { mode: 0o600 },
            ),
          ).toEqual('landed'),
        );
        expect(seen).toEqual([
          'sync above',
          `sync ${basename(dir)}`,
          'sync draft',
          'link draft one.json',
          'sync events',
        ]);
        expect(readFileSync(path, 'utf8')).toEqual('kept');
        expect(statSync(path).mode & 0o777).toEqual(0o600);
        expect(readdirSync(join(dir, 'above', 'events'))).toEqual(['one.json']);
      });
    });
  });

  given('[case2] a file by that name', () => {
    const genPathTaken = (): string => {
      const path = join(genTempDir({ slug: 'durable-c2' }), 'one.json');
      setFileDurable({ path, content: 'first', atPeer: 'refuse' });
      return path;
    };

    when('[t0] the second is to refuse', () => {
      then('the first one stays, and it says so', () => {
        const path = genPathTaken();
        expect(
          setFileDurable({ path, content: 'second', atPeer: 'refuse' }),
        ).toEqual('taken');
        expect(readFileSync(path, 'utf8')).toEqual('first');
        expect(readdirSync(join(path, '..'))).toEqual(['one.json']);
      });
    });

    when('[t1] the second is to replace', () => {
      then('it is in its place, by one rename between two syncs', () => {
        const path = genPathTaken();
        const seen = getCallsSeen(() =>
          expect(
            setFileDurable({ path, content: 'second', atPeer: 'replace' }),
          ).toEqual('landed'),
        );
        expect(seen).toEqual([
          'sync draft',
          'rename draft one.json',
          `sync ${basename(join(path, '..'))}`,
        ]);
        expect(readFileSync(path, 'utf8')).toEqual('second');
      });
    });
  });

  given('[case3] a draft', () => {
    when('[t0] it is dropped', () => {
      then('there is naught of it', () => {
        const dir = genTempDir({ slug: 'durable-c3' });
        const draft = genFileDurableDraft({
          path: join(dir, 'one.json'),
          content: 'x',
        });
        expect(readdirSync(dir)).toHaveLength(1);
        draft.drop();
        expect(readdirSync(dir)).toEqual([]);
      });
    });
  });

  given('[case4] a disk that takes no more', () => {
    when('[t0] a file is to take the place of one that is there', () => {
      then('it fails, that one is whole, and no draft is left', () => {
        // a limit on a file's size fails the same write as a full disk does, with no root
        const dir = genTempDir({ slug: 'durable-c4' });
        const path = join(dir, 'one.json');
        setFileDurable({ path, content: 'first', atPeer: 'refuse' });
        const program = [
          `const { setFileDurable } = require(${JSON.stringify(join(__dirname, 'setFileDurable'))});`,
          `setFileDurable({ path: ${JSON.stringify(path)}, content: 'x'.repeat(1_000_000), atPeer: 'replace' });`,
        ].join('\n');
        const child = spawnSync(
          'bash',
          [
            '-c',
            'ulimit -f 100; exec "$0" -r tsx/cjs -e "$1"',
            process.execPath,
            program,
          ],
          { env: { ...process.env, TSX_DISABLE_CACHE: '1' } },
        );
        expect(child.stderr.toString('utf8')).toContain('EFBIG');
        expect(child.status).not.toEqual(0);
        expect(readFileSync(path, 'utf8')).toEqual('first');
        expect(readdirSync(dir)).toEqual(['one.json']);
      });
    });
  });
});
