import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import {
  lstatSync,
  readFileSync,
  readlinkSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { setLinkInPlace } from './setLinkInPlace';

describe('setLinkInPlace', () => {
  given('[case1] a path that is free', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'setLinkInPlace-created' });
      writeFileSync(join(dir, 'source.md'), 'the source\n');
      const path = join(dir, 'link.md');
      return {
        dir,
        path,
        result: setLinkInPlace({ path, target: 'source.md' }),
      };
    });

    when('[t0] the link is set', () => {
      then('it is created, and leads to the target', () => {
        expect(scene.result).toEqual({ status: 'created' });
        expect(readlinkSync(scene.path)).toEqual('source.md');
        expect(readFileSync(scene.path, 'utf8')).toEqual('the source\n');
      });
    });
  });

  given('[case2] a link that leads there already', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'setLinkInPlace-unchanged' });
      writeFileSync(join(dir, 'source.md'), 'the source\n');
      const path = join(dir, 'link.md');
      symlinkSync('source.md', path);
      const inodeBefore = lstatSync(path).ino;
      return {
        path,
        inodeBefore,
        result: setLinkInPlace({ path, target: 'source.md' }),
      };
    });

    when('[t0] the link is set again', () => {
      then('it is unchanged, and no write is made', () => {
        expect(scene.result).toEqual({ status: 'unchanged' });
        expect(lstatSync(scene.path).ino).toEqual(scene.inodeBefore);
      });
    });
  });

  given('[case3] a link that leads elsewhere', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'setLinkInPlace-updated' });
      writeFileSync(join(dir, 'old.md'), 'the old\n');
      writeFileSync(join(dir, 'source.md'), 'the source\n');
      const path = join(dir, 'link.md');
      symlinkSync('old.md', path);
      return { path, result: setLinkInPlace({ path, target: 'source.md' }) };
    });

    when('[t0] the link is set', () => {
      then('it is updated, and leads to the target now', () => {
        expect(scene.result).toEqual({ status: 'updated' });
        expect(readlinkSync(scene.path)).toEqual('source.md');
      });
    });
  });

  given('[case4] a file there, in place of a link', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'setLinkInPlace-file' });
      writeFileSync(join(dir, 'source.md'), 'the source\n');
      const path = join(dir, 'link.md');
      writeFileSync(path, 'a file\n');
      return { path, result: setLinkInPlace({ path, target: 'source.md' }) };
    });

    when('[t0] the link is set', () => {
      then('the file gives way to the link, and it is told as updated', () => {
        expect(scene.result).toEqual({ status: 'updated' });
        expect(lstatSync(scene.path).isSymbolicLink()).toEqual(true);
        expect(readFileSync(scene.path, 'utf8')).toEqual('the source\n');
      });
    });
  });
});
