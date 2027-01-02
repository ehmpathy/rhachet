import { given, then, useBeforeAll, when } from 'test-fns';

import { genTempDirPhysical } from '@src/.test/infra/genTempDirPhysical';

import {
  chmodSync,
  lstatSync,
  mkdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { setDirReadonlyExecutable } from './setDirReadonlyExecutable';

/** the permission bits of a path, as an octal text */
const getModeOf = (input: { path: string }): string =>
  (lstatSync(input.path).mode & 0o777).toString(8);

describe('setDirReadonlyExecutable', () => {
  given(
    '[case1] a dir of files, a dir in it, and a link up to its parent',
    () => {
      const scene = useBeforeAll(async () => {
        const dir = genTempDirPhysical({ slug: 'dir-readonly-executable' });
        mkdirSync(join(dir, 'skills', 'deep'), { recursive: true });
        writeFileSync(join(dir, 'skills', 'say.hello.sh'), 'echo hello\n');
        writeFileSync(
          join(dir, 'skills', 'deep', 'tide.feed.sh'),
          'echo tide\n',
        );
        symlinkSync('..', join(dir, 'skills', 'deep', 'up'));
        return { dir };
      });
      afterAll(() => {
        // a dir that is readonly cannot be taken out, so it is given back its write
        for (const path of ['skills/deep', 'skills', '.'])
          chmodSync(join(scene.dir, path), 0o755);
        rmSync(scene.dir, { recursive: true, force: true });
      });

      when('[t0] the dir is set', () => {
        useBeforeAll(async () => {
          setDirReadonlyExecutable({ dir: scene.dir });
          return { dir: scene.dir };
        });

        then('each file is readonly and executable', () => {
          expect(
            getModeOf({ path: join(scene.dir, 'skills/say.hello.sh') }),
          ).toEqual('555');
          expect(
            getModeOf({ path: join(scene.dir, 'skills/deep/tide.feed.sh') }),
          ).toEqual('555');
        });

        then(
          'each dir, the dir itself among them, is readonly and executable',
          () => {
            expect(getModeOf({ path: scene.dir })).toEqual('555');
            expect(getModeOf({ path: join(scene.dir, 'skills') })).toEqual(
              '555',
            );
            expect(getModeOf({ path: join(scene.dir, 'skills/deep') })).toEqual(
              '555',
            );
          },
        );

        then(
          'a link is not followed, so it ends and it is left as it is',
          () => {
            expect(
              lstatSync(join(scene.dir, 'skills/deep/up')).isSymbolicLink(),
            ).toEqual(true);
          },
        );
      });
    },
  );
});
