import { ConstraintError } from 'helpful-errors';
import { genTempDir, getError, given, then, when } from 'test-fns';

import { asSnapshotSafe } from '@src/.test/infra/asSnapshotSafe';
import { ContextCli } from '@src/domain.objects/ContextCli';

import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { persistPrepareEntries } from './persistPrepareEntries';

/**
 * .what = read the scripts of the package.json in a dir
 */
const getScripts = (input: { dir: string }): Record<string, string> =>
  JSON.parse(readFileSync(join(input.dir, 'package.json'), 'utf-8')).scripts;

/**
 * .what = a cli context rooted at a dir
 */
const asContext = (input: { dir: string }) =>
  new ContextCli({ cwd: input.dir, gitroot: input.dir });

/**
 * .what = an error's message with the temp dir masked, both its name and its real path
 * .why = the message quotes the absolute path it weighed; a snapshot must read the same on
 *        every host (`rule.require.mask-both-names-of-a-temp-dir`)
 */
const asMessageSafe = (input: { error: Error; dir: string }): string =>
  asSnapshotSafe({
    of: input.error.message,
    masks: [
      { path: input.dir, into: '$TEMP_DIR' },
      { path: realpathSync(input.dir), into: '$TEMP_DIR' },
    ],
  });

describe('persistPrepareEntries', () => {
  given('[case1] no prepare entries', () => {
    when('[t0] the entries are persisted', () => {
      const tempDir = genTempDir({ slug: 'persistPrepareEntries-c1t0' });
      beforeEach(() => {
        writeFileSync(
          join(tempDir, 'package.json'),
          JSON.stringify({ name: 'test-pkg', scripts: { test: 'jest' } }),
        );
      });

      then('prepare:rhachet is created as a bare rhachet init', async () => {
        const result = await persistPrepareEntries(
          {},
          asContext({ dir: tempDir }),
        );
        expect(result.prepareRhachet.effect).toEqual('CREATED');
        expect(getScripts({ dir: tempDir })['prepare:rhachet']).toEqual(
          'rhachet init',
        );
      });

      then('prepare is created with npm run prepare:rhachet', async () => {
        const result = await persistPrepareEntries(
          {},
          asContext({ dir: tempDir }),
        );
        expect(result.prepare.effect).toEqual('CREATED');
        expect(getScripts({ dir: tempDir }).prepare).toEqual(
          'npm run prepare:rhachet',
        );
      });
    });
  });

  given('[case2] a role-list prepare:rhachet that names a role list', () => {
    when('[t0] the entries are persisted', () => {
      const tempDir = genTempDir({ slug: 'persistPrepareEntries-c2t0' });
      beforeEach(() => {
        writeFileSync(
          join(tempDir, 'package.json'),
          JSON.stringify({
            name: 'test-pkg',
            scripts: {
              'prepare:rhachet': 'rhachet init --hooks --roles mechanic',
              prepare: 'npm run prepare:rhachet',
            },
          }),
        );
      });

      then('prepare:rhachet becomes a bare rhachet init', async () => {
        const result = await persistPrepareEntries(
          {},
          asContext({ dir: tempDir }),
        );
        expect(result.prepareRhachet.effect).toEqual('UPDATED');
        expect(getScripts({ dir: tempDir })['prepare:rhachet']).toEqual(
          'rhachet init',
        );
      });

      then('prepare is unchanged (idempotent)', async () => {
        const result = await persistPrepareEntries(
          {},
          asContext({ dir: tempDir }),
        );
        expect(result.prepare.effect).toEqual('FOUND');
        expect(getScripts({ dir: tempDir }).prepare).toEqual(
          'npm run prepare:rhachet',
        );
      });
    });
  });

  given('[case3] prepare entry extant (husky install)', () => {
    when('[t0] the entries are persisted', () => {
      const tempDir = genTempDir({ slug: 'persistPrepareEntries-c3t0' });
      beforeEach(() => {
        writeFileSync(
          join(tempDir, 'package.json'),
          JSON.stringify({
            name: 'test-pkg',
            scripts: { prepare: 'husky install' },
          }),
        );
      });

      then('prepare is appended with && npm run prepare:rhachet', async () => {
        const result = await persistPrepareEntries(
          {},
          asContext({ dir: tempDir }),
        );
        expect(result.prepare.effect).toEqual('APPENDED');
        expect(getScripts({ dir: tempDir }).prepare).toEqual(
          'husky install && npm run prepare:rhachet',
        );
      });
    });

    when('[t1] prepare already has rhachet', () => {
      const tempDir = genTempDir({ slug: 'persistPrepareEntries-c3t1' });
      beforeEach(() => {
        writeFileSync(
          join(tempDir, 'package.json'),
          JSON.stringify({
            name: 'test-pkg',
            scripts: { prepare: 'husky install && npm run prepare:rhachet' },
          }),
        );
      });

      then('prepare is unchanged (idempotent)', async () => {
        const result = await persistPrepareEntries(
          {},
          asContext({ dir: tempDir }),
        );
        expect(result.prepare.effect).toEqual('FOUND');
        expect(getScripts({ dir: tempDir }).prepare).toEqual(
          'husky install && npm run prepare:rhachet',
        );
      });
    });
  });

  given('[case4] error boundaries', () => {
    when('[t0] no package.json', () => {
      const tempDir = genTempDir({ slug: 'persistPrepareEntries-c4t0' });

      then('error: no package.json found', async () => {
        expect(existsSync(join(tempDir, 'package.json'))).toBe(false);
        const error = await getError(
          persistPrepareEntries({}, asContext({ dir: tempDir })),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain('no package.json found');
        expect(error.message).toContain('pnpm init');
        expect(asMessageSafe({ error, dir: tempDir })).toMatchSnapshot();
      });
    });

    when('[t1] invalid package.json', () => {
      const tempDir = genTempDir({ slug: 'persistPrepareEntries-c4t1' });
      beforeEach(() => {
        writeFileSync(join(tempDir, 'package.json'), '{ invalid json }');
      });

      then('error: invalid package.json', async () => {
        const error = await getError(
          persistPrepareEntries({}, asContext({ dir: tempDir })),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain('invalid package.json');
        expect(error.message).toContain('fix the json at the parse error');
        expect(asMessageSafe({ error, dir: tempDir })).toMatchSnapshot();
      });
    });
  });

  given('[case6] `--prep` from a subdir of the repo', () => {
    when('[t0] the entries are persisted with cwd = <repo>/src', () => {
      const tempDir = genTempDir({ slug: 'persistPrepareEntries-c6t0' });
      beforeEach(() => {
        writeFileSync(
          join(tempDir, 'package.json'),
          JSON.stringify({ name: 'test-pkg', scripts: { test: 'jest' } }),
        );
      });

      then(
        'the gitroot package.json is written, whatever the cwd (requirement case 28)',
        async () => {
          const result = await persistPrepareEntries(
            {},
            new ContextCli({ cwd: join(tempDir, 'src'), gitroot: tempDir }),
          );
          expect(result.prepareRhachet.effect).toEqual('CREATED');
          expect(getScripts({ dir: tempDir })['prepare:rhachet']).toEqual(
            'rhachet init',
          );
        },
      );
    });
  });

  given('[case5] rhachet-roles-* repo', () => {
    when('[t0] the entries are persisted', () => {
      const tempDir = genTempDir({ slug: 'persistPrepareEntries-c5t0' });
      beforeEach(() => {
        writeFileSync(
          join(tempDir, 'package.json'),
          JSON.stringify({
            name: 'rhachet-roles-ehmpathy',
            scripts: { build: 'tsc' },
          }),
        );
      });

      then('prepare:rhachet builds first', async () => {
        const result = await persistPrepareEntries(
          {},
          asContext({ dir: tempDir }),
        );
        expect(result.prepareRhachet.effect).toEqual('CREATED');
        expect(getScripts({ dir: tempDir })['prepare:rhachet']).toEqual(
          'npm run build && rhachet init',
        );
      });
    });

    when(
      '[t1] a role-list prepare:rhachet with a build prefix and a role list',
      () => {
        const tempDir = genTempDir({ slug: 'persistPrepareEntries-c5t1' });
        beforeEach(() => {
          writeFileSync(
            join(tempDir, 'package.json'),
            JSON.stringify({
              name: 'rhachet-roles-ehmpathy',
              scripts: {
                build: 'tsc',
                'prepare:rhachet':
                  'npm run build && rhachet init --hooks --roles behaver driver',
                prepare: 'npm run prepare:rhachet',
              },
            }),
          );
        });

        then(
          'prepare:rhachet is updated: the build prefix stays, the role list goes (S7)',
          async () => {
            const result = await persistPrepareEntries(
              {},
              asContext({ dir: tempDir }),
            );
            expect(result.prepareRhachet.effect).toEqual('UPDATED');
            expect(getScripts({ dir: tempDir })['prepare:rhachet']).toEqual(
              'npm run build && rhachet init',
            );
          },
        );
      },
    );
  });
});
