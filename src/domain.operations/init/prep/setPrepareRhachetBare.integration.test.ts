import { genTempDir, given, then, when } from 'test-fns';

import { withCapturedStreams } from '@src/.test/assets/withCapturedStreams';
import { ContextCli } from '@src/domain.objects/ContextCli';

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setPrepareRhachetBare } from './setPrepareRhachetBare';

/**
 * .what = proof for inventory.of=requirements.case=1 (critical): `prepare:rhachet` holds no
 *         role list, so no install can replay a removed role over the repo actor record
 */
describe('setPrepareRhachetBare', () => {
  given(
    '[case1] a role-list prepare:rhachet entry that names a role list',
    () => {
      const dir = genTempDir({ slug: 'setPrepareRhachetBare-c1' });
      const pkgBefore = {
        name: 'test-pkg',
        scripts: {
          test: 'jest',
          'prepare:rhachet':
            'rhachet init --hooks --roles mechanic xyz behaver',
          prepare: 'husky install && npm run prepare:rhachet',
        },
      };

      when('[t0] the entry is rewritten', () => {
        then(
          'the entry becomes a bare rhachet init; every other entry stays',
          async () => {
            writeFileSync(join(dir, 'package.json'), JSON.stringify(pkgBefore));
            const result = await setPrepareRhachetBare(
              {},
              new ContextCli({ cwd: dir, gitroot: dir }),
            );
            expect(result.effect).toEqual('UPDATED');
            const pkgAfter = JSON.parse(
              readFileSync(join(dir, 'package.json'), 'utf-8'),
            );
            expect(pkgAfter.scripts).toEqual({
              test: 'jest',
              'prepare:rhachet': 'rhachet init',
              prepare: 'husky install && npm run prepare:rhachet',
            });
          },
        );
      });

      when('[t0.1] the entry is rewritten, and the report is read', () => {
        then(
          'the report names the entry and its new command, line for line',
          async () => {
            writeFileSync(join(dir, 'package.json'), JSON.stringify(pkgBefore));
            const { out } = await withCapturedStreams({
              run: async () =>
                await setPrepareRhachetBare(
                  {},
                  new ContextCli({ cwd: dir, gitroot: dir }),
                ),
            });
            expect(out.split('\n')).toEqual([
              '',
              '📦 persist prepare entries...',
              '   ↻ [updated] scripts["prepare:rhachet"]',
              '      └─ rhachet init',
              '',
              '',
            ]);
          },
        );
      });

      when('[t1] the entry is rewritten a second time', () => {
        then(
          'the bare entry is FOUND and the file is left as it was',
          async () => {
            writeFileSync(join(dir, 'package.json'), JSON.stringify(pkgBefore));
            await setPrepareRhachetBare(
              {},
              new ContextCli({ cwd: dir, gitroot: dir }),
            );
            const contentAfterFirst = readFileSync(
              join(dir, 'package.json'),
              'utf-8',
            );
            const result = await setPrepareRhachetBare(
              {},
              new ContextCli({ cwd: dir, gitroot: dir }),
            );
            expect(result.effect).toEqual('FOUND');
            expect(readFileSync(join(dir, 'package.json'), 'utf-8')).toEqual(
              contentAfterFirst,
            );
          },
        );
      });
    },
  );

  given('[case2] a package.json with no prepare:rhachet entry', () => {
    const dir = genTempDir({ slug: 'setPrepareRhachetBare-c2' });

    when('[t0] the entry is rewritten', () => {
      then('the effect is ABSENT and the file is left as it was', async () => {
        const content = JSON.stringify({ name: 'test-pkg', scripts: {} });
        writeFileSync(join(dir, 'package.json'), content);
        const result = await setPrepareRhachetBare(
          {},
          new ContextCli({ cwd: dir, gitroot: dir }),
        );
        expect(result.effect).toEqual('ABSENT');
        expect(readFileSync(join(dir, 'package.json'), 'utf-8')).toEqual(
          content,
        );
      });
    });
  });

  given('[case4] an init run from a subdir of the repo', () => {
    const dir = genTempDir({ slug: 'setPrepareRhachetBare-c4' });

    when('[t0] the entry is rewritten', () => {
      then(
        'the gitroot package.json is rewritten, not the subdir',
        async () => {
          writeFileSync(
            join(dir, 'package.json'),
            JSON.stringify({
              name: 'test-pkg',
              scripts: { 'prepare:rhachet': 'rhachet init --roles mechanic' },
            }),
          );
          mkdirSync(join(dir, 'src'), { recursive: true });
          const result = await setPrepareRhachetBare(
            {},
            new ContextCli({ cwd: join(dir, 'src'), gitroot: dir }),
          );
          expect(result.effect).toEqual('UPDATED');
          expect(
            JSON.parse(readFileSync(join(dir, 'package.json'), 'utf-8'))
              .scripts,
          ).toEqual({ 'prepare:rhachet': 'rhachet init' });
        },
      );
    });
  });

  given('[case3] a dir with no package.json', () => {
    const dir = genTempDir({ slug: 'setPrepareRhachetBare-c3' });

    when('[t0] the entry is rewritten', () => {
      then('the effect is ABSENT', async () => {
        const result = await setPrepareRhachetBare(
          {},
          new ContextCli({ cwd: dir, gitroot: dir }),
        );
        expect(result.effect).toEqual('ABSENT');
      });
    });
  });
});
