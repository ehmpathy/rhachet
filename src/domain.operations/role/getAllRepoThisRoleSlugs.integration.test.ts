import { given, then, useThen, when } from 'test-fns';

import { genTestTempDir } from '@src/.test/infra/genTestTempDir';
import { ContextCli } from '@src/domain.objects/ContextCli';

import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { getAllRepoThisRoleSlugs } from './getAllRepoThisRoleSlugs';

describe('getAllRepoThisRoleSlugs', () => {
  given('[case1] a repo with .this roles under repo=.this', () => {
    const testDir = genTestTempDir({
      base: __dirname,
      name: 'getAllRepoThisRoleSlugs-with-this',
    });

    beforeAll(() => {
      testDir.setup();
      // .this roles live under repo=.this
      mkdirSync(join(testDir.path, '.agent/repo=.this/role=homegrown'), {
        recursive: true,
      });
      mkdirSync(join(testDir.path, '.agent/repo=.this/role=bespoke'), {
        recursive: true,
      });
      // a package-linked role under a package repo (must be excluded)
      mkdirSync(join(testDir.path, '.agent/repo=ehmpathy/role=mechanic'), {
        recursive: true,
      });
    });

    afterAll(() => testDir.teardown());

    when('[t0] getAllRepoThisRoleSlugs is called', () => {
      // wrapped in an object: the shared-result proxy hands back a plain object, never an array
      const result = useThen('it succeeds', () => ({
        slugs: getAllRepoThisRoleSlugs(
          {},
          new ContextCli({ cwd: testDir.path, gitroot: testDir.path }),
        ),
      }));

      then('returns only the repo=.this role slugs, in slug order', () => {
        expect(result.slugs).toEqual(['bespoke', 'homegrown']);
      });

      then('excludes package repo roles', () => {
        expect(result.slugs).not.toContain('mechanic');
      });
    });

    when(
      '[t1] getAllRepoThisRoleSlugs is called from a subdir of the repo',
      () => {
        then(
          'still returns the repo=.this role slugs, read at the gitroot',
          () => {
            const context = new ContextCli({
              cwd: join(testDir.path, 'src'),
              gitroot: testDir.path,
            });
            const slugs = getAllRepoThisRoleSlugs({}, context);
            expect(slugs).toEqual(['bespoke', 'homegrown']);
          },
        );
      },
    );
  });

  given('[case2] a repo without .agent/', () => {
    when('[t0] getAllRepoThisRoleSlugs is called', () => {
      then('returns an empty array', () => {
        const context = new ContextCli({
          cwd: '/tmp/nonexistent-dir-this-98765',
          gitroot: '/tmp/nonexistent-dir-this-98765',
        });
        const slugs = getAllRepoThisRoleSlugs({}, context);
        expect(slugs).toEqual([]);
      });
    });
  });

  given('[case3] a repo with .agent/ but no repo=.this', () => {
    const testDir = genTestTempDir({
      base: __dirname,
      name: 'getAllRepoThisRoleSlugs-no-this',
    });

    beforeAll(() => {
      testDir.setup();
      // only a package-linked role, no repo=.this
      mkdirSync(join(testDir.path, '.agent/repo=ehmpathy/role=mechanic'), {
        recursive: true,
      });
    });

    afterAll(() => testDir.teardown());

    when('[t0] getAllRepoThisRoleSlugs is called', () => {
      then('returns an empty array', () => {
        const context = new ContextCli({
          cwd: testDir.path,
          gitroot: testDir.path,
        });
        const slugs = getAllRepoThisRoleSlugs({}, context);
        expect(slugs).toEqual([]);
      });
    });
  });
});
