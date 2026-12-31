import { genTempDir, given, then, when } from 'test-fns';

import { genSampleMechGate } from '@src/.test/infra/genSampleMechGate';
import { asMechTreeHash } from '@src/domain.operations/mech/budget/asMechTreeHash';

import { spawn } from 'node:child_process';
import { once } from 'node:events';
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
  symlinkSync,
} from 'node:fs';
import { join } from 'node:path';
import { genMechTreeDir } from './genMechTreeDir';

const runtimeBefore = process.env['XDG_RUNTIME_DIR'];
const setRuntime = (dir: string): string => {
  process.env['XDG_RUNTIME_DIR'] = dir;
  return dir;
};

/** what is in a dir and below it, each with who may read it */
const getAllBelow = (dir: string): string[] =>
  Array.from(readdirSync(dir, { recursive: true }), String)
    .sort()
    .flatMap((name) => [
      `${name} ${(statSync(join(dir, name)).mode & 0o777).toString(8)}`,
    ]);

describe('genMechTreeDir', () => {
  afterAll(() => {
    if (runtimeBefore === undefined) delete process.env['XDG_RUNTIME_DIR'];
    else process.env['XDG_RUNTIME_DIR'] = runtimeBefore;
  });

  given('[case1] a worktree that a link leads to', () => {
    const runtime = genTempDir({ slug: 'tree-dir-c1-run' });
    const tree = realpathSync(genTempDir({ slug: 'tree-dir-c1' }));
    const link = join(genTempDir({ slug: 'tree-dir-c1-link' }), 'link');
    symlinkSync(tree, link);
    beforeAll(() => {
      setRuntime(runtime);
    });

    when('[t0] its dir is made', () => {
      then("it is named by the real path, and is this person's alone", () => {
        const made = genMechTreeDir({ gitroot: link });
        const tree8 = asMechTreeHash({ path: tree });
        const dir = join(runtime, 'rhachet', tree8);
        expect(made).toEqual({ tree, tree8, dir });
        expect(readFileSync(join(dir, 'tree'), 'utf8')).toEqual(`${tree}\n`);
        expect(getAllBelow(runtime)).toEqual([
          'rhachet 700',
          `rhachet/${tree8} 700`,
          `rhachet/${tree8}/invocations 700`,
          `rhachet/${tree8}/tree 600`,
        ]);
      });
    });

    when('[t1] it is asked for again', () => {
      then('it is the same one, untouched', () => {
        const made = genMechTreeDir({ gitroot: tree });
        const before = statSync(join(made?.dir ?? '', 'tree')).ino;
        expect(genMechTreeDir({ gitroot: tree })).toEqual(made);
        expect(statSync(join(made?.dir ?? '', 'tree')).ino).toEqual(before);
      });
    });
  });

  given('[case2] one that was cut short before its `tree` was there', () => {
    when('[t0] the next one comes', () => {
      then('it writes that file', () => {
        const runtime = setRuntime(genTempDir({ slug: 'tree-dir-c2-run' }));
        const tree = realpathSync(genTempDir({ slug: 'tree-dir-c2' }));
        const dir = join(runtime, 'rhachet', asMechTreeHash({ path: tree }));
        mkdirSync(dir, { recursive: true });
        genMechTreeDir({ gitroot: tree });
        expect(readFileSync(join(dir, 'tree'), 'utf8')).toEqual(`${tree}\n`);
      });
    });
  });

  given('[case3] a box with no runtime dir', () => {
    when('[t0] a dir is asked for', () => {
      then('there is none, and none is made', () => {
        const absent = setRuntime(
          join(genTempDir({ slug: 'tree-dir-c3-run' }), 'absent'),
        );
        const tree = genTempDir({ slug: 'tree-dir-c3' });
        expect(genMechTreeDir({ gitroot: tree })).toEqual(null);
        expect(() => statSync(absent)).toThrow('ENOENT');
      });
    });
  });

  given('[case4] twelve processes that ask at once', () => {
    when('[t0] none is there yet', () => {
      then('there is one dir, and one whole file', async () => {
        const runtime = genTempDir({ slug: 'tree-dir-c4-run' });
        const tree = realpathSync(genTempDir({ slug: 'tree-dir-c4' }));
        const program = `require(${JSON.stringify(join(__dirname, 'genMechTreeDir'))}).genMechTreeDir({ gitroot: ${JSON.stringify(tree)} })`;
        const codes = await Promise.all(
          Array.from({ length: 12 }, async () => {
            const child = spawn(
              process.execPath,
              ['-r', 'tsx/cjs', '-e', program],
              {
                env: { ...process.env, XDG_RUNTIME_DIR: runtime },
                stdio: ['ignore', 'ignore', 'inherit'],
              },
            );
            const [code] = await once(child, 'close');
            return code;
          }),
        );
        expect(codes).toEqual(Array.from({ length: 12 }, () => 0));
        const [tree8 = '', ...others] = readdirSync(join(runtime, 'rhachet'));
        expect(others).toEqual([]);
        const dir = join(runtime, 'rhachet', tree8);
        expect(readdirSync(dir).sort()).toEqual(['invocations', 'tree']);
        expect(readFileSync(join(dir, 'tree'), 'utf8')).toEqual(`${tree}\n`);
      });
    });
  });

  given('[case5] the gate, which makes the same dir', () => {
    when('[t0] each is the first in a runtime dir of its own', () => {
      then('the two dirs are alike', async () => {
        const sample = await genSampleMechGate({
          slug: 'tree-dir-c5',
          files: {},
        });
        const { exit } = await sample.invoke({ does: 'exit 0' });
        expect(exit).toEqual(0);
        setRuntime(genTempDir({ slug: 'tree-dir-c5-run' }));
        const ours = genMechTreeDir({ gitroot: sample.repo.gitroot });
        const [dirOfGate, dirOfOurs] = [sample.runtimeOfTree, ours?.dir ?? ''];
        expect(ours?.tree8).toEqual(sample.runtimeOfTree.split('/').at(-1));
        for (const name of ['tree', 'invocations'])
          expect(statSync(join(dirOfOurs, name)).mode).toEqual(
            statSync(join(dirOfGate, name)).mode,
          );
        expect(readFileSync(join(dirOfOurs, 'tree'))).toEqual(
          readFileSync(join(dirOfGate, 'tree')),
        );
        sample.teardown();
      });
    });
  });
});
