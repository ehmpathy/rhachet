import { ConstraintError } from 'helpful-errors';
import { getError, given, then, when } from 'test-fns';

import { setMockLinkedRole } from '@src/.test/assets/setMockLinkedRole';
import { genTestTempDir } from '@src/.test/infra';
import { asSnapshotSafe } from '@src/.test/infra/asSnapshotSafe';
import { ContextCli } from '@src/domain.objects/ContextCli';

import {
  existsSync,
  mkdirSync,
  realpathSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, resolve } from 'node:path';
import { execRoleUnlink } from './execRoleUnlink';

describe('execRoleUnlink (integration)', () => {
  given('[case1] a linked role that is the only role under its repo', () => {
    const testDir = genTestTempDir({ base: __dirname, name: 'execRoleUnlink' });

    beforeAll(() => {
      testDir.setup();
      writeFileSync(resolve(testDir.path, 'src.md'), '# source');
      setMockLinkedRole({
        agentDir: resolve(testDir.path, '.agent'),
        repo: 'ehmpathy',
        role: 'reviewer',
        sourceReadme: resolve(testDir.path, 'src.md'),
      });
    });
    afterAll(() => testDir.teardown());

    when('[t0] execRoleUnlink removes the role', () => {
      then('reports removed and cleans the empty repo dir (e12)', () => {
        const context = new ContextCli({
          cwd: testDir.path,
          gitroot: testDir.path,
        });
        const result = execRoleUnlink(
          { repo: 'ehmpathy', role: 'reviewer' },
          context,
        );
        expect(result.status).toEqual('removed');
        const agentDir = resolve(testDir.path, '.agent');
        expect(
          existsSync(resolve(agentDir, 'repo=ehmpathy', 'role=reviewer')),
        ).toEqual(false);
        // parent repo dir cleaned since no other role= remained
        expect(existsSync(resolve(agentDir, 'repo=ehmpathy'))).toEqual(false);
      });
    });
  });

  given('[case2] a repo with two linked roles', () => {
    const testDir = genTestTempDir({
      base: __dirname,
      name: 'execRoleUnlink-two',
    });

    beforeAll(() => {
      testDir.setup();
      writeFileSync(resolve(testDir.path, 'src.md'), '# source');
      const agentDir = resolve(testDir.path, '.agent');
      setMockLinkedRole({
        agentDir,
        repo: 'ehmpathy',
        role: 'reviewer',
        sourceReadme: resolve(testDir.path, 'src.md'),
      });
      setMockLinkedRole({
        agentDir,
        repo: 'ehmpathy',
        role: 'mechanic',
        sourceReadme: resolve(testDir.path, 'src.md'),
      });
    });
    afterAll(() => testDir.teardown());

    when('[t0] one role is removed', () => {
      then('removes only that role and keeps the repo dir', () => {
        const context = new ContextCli({
          cwd: testDir.path,
          gitroot: testDir.path,
        });
        const result = execRoleUnlink(
          { repo: 'ehmpathy', role: 'reviewer' },
          context,
        );
        expect(result.status).toEqual('removed');
        const agentDir = resolve(testDir.path, '.agent');
        expect(
          existsSync(resolve(agentDir, 'repo=ehmpathy', 'role=reviewer')),
        ).toEqual(false);
        // repo dir stays because mechanic is still linked
        expect(existsSync(resolve(agentDir, 'repo=ehmpathy'))).toEqual(true);
        expect(
          existsSync(resolve(agentDir, 'repo=ehmpathy', 'role=mechanic')),
        ).toEqual(true);
      });
    });
  });

  given('[case3] a role that is not linked (e2 idempotent)', () => {
    const testDir = genTestTempDir({
      base: __dirname,
      name: 'execRoleUnlink-absent',
    });

    beforeAll(() => testDir.setup());
    afterAll(() => testDir.teardown());

    when('[t0] execRoleUnlink targets an absent role', () => {
      then('reports absent without error', () => {
        const context = new ContextCli({
          cwd: testDir.path,
          gitroot: testDir.path,
        });
        const result = execRoleUnlink(
          { repo: 'ehmpathy', role: 'nonesuch' },
          context,
        );
        expect(result.status).toEqual('absent');
      });
    });
  });

  given('[case4] a role dir containing a broken symlink (e13)', () => {
    const testDir = genTestTempDir({
      base: __dirname,
      name: 'execRoleUnlink-broken',
    });

    beforeAll(() => {
      testDir.setup();
      const repoRoleDir = resolve(
        testDir.path,
        '.agent',
        'repo=ehmpathy',
        'role=reviewer',
      );
      mkdirSync(repoRoleDir, { recursive: true });
      // point the symlink at a source that does not exist → broken link
      symlinkSync(
        resolve(testDir.path, 'does-not-exist.md'),
        resolve(repoRoleDir, 'readme.md'),
        'file',
      );
    });
    afterAll(() => testDir.teardown());

    when('[t0] execRoleUnlink removes the role', () => {
      then('removes the broken link without throw', () => {
        const context = new ContextCli({
          cwd: testDir.path,
          gitroot: testDir.path,
        });
        const result = execRoleUnlink(
          { repo: 'ehmpathy', role: 'reviewer' },
          context,
        );
        expect(result.status).toEqual('removed');
        expect(
          existsSync(
            resolve(testDir.path, '.agent', 'repo=ehmpathy', 'role=reviewer'),
          ),
        ).toEqual(false);
      });
    });
  });

  given('[case5] a repo=.this role (e11)', () => {
    const testDir = genTestTempDir({
      base: __dirname,
      name: 'execRoleUnlink-native',
    });

    beforeAll(() => testDir.setup());
    afterAll(() => testDir.teardown());

    when('[t0] execRoleUnlink targets a repo=.this lens', () => {
      then(
        'throws — .this roles cannot be unlinked; the hint names the init removal',
        async () => {
          const context = new ContextCli({
            cwd: testDir.path,
            gitroot: testDir.path,
          });
          const error = await getError(() =>
            execRoleUnlink({ repo: '.this', role: 'persona.carol' }, context),
          );
          expect(error).toBeInstanceOf(ConstraintError);
          expect(error.message).toContain('.this roles');
          expect(error.message).toContain('run: rhx init -persona.carol');
          expect(error.message).toMatchSnapshot();
        },
      );
    });

    when('[t1] execRoleUnlink targets repo=.this/role=any', () => {
      then(
        'the hint never names `rhx init -any`, which init refuses: any is always ambient (F3)',
        async () => {
          const context = new ContextCli({
            cwd: testDir.path,
            gitroot: testDir.path,
          });
          const error = await getError(() =>
            execRoleUnlink({ repo: '.this', role: 'any' }, context),
          );
          expect(error).toBeInstanceOf(ConstraintError);
          expect(error.message).toContain('always ambient');
          expect(error.message).not.toContain('run: rhx init -any');
        },
      );
    });
  });

  given('[case6] a role slug that escapes the git repo', () => {
    const testDir = genTestTempDir({
      base: __dirname,
      name: 'execRoleUnlink-traversal',
    });

    beforeAll(() => testDir.setup());
    afterAll(() => testDir.teardown());

    when('[t0] execRoleUnlink targets a path outside the gitroot', () => {
      then('throws a ConstraintError — the caller must fix the slug', () => {
        const context = new ContextCli({
          cwd: testDir.path,
          gitroot: testDir.path,
        });
        const error = getError(() =>
          execRoleUnlink(
            // `role=..` is one plain segment; the next four `..` climb past the gitroot
            { repo: 'ehmpathy', role: '../../../../../outside' },
            context,
          ),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain(
          'refuse to unlink a path outside the git repo',
        );
        expect(error.message).toContain('may not hold ../');
        expect(
          asSnapshotSafe({
            of: error.message,
            masks: [
              { path: dirname(testDir.path), into: '$TEMP_PARENT' },
              {
                path: realpathSync(dirname(testDir.path)),
                into: '$TEMP_PARENT',
              },
            ],
          }),
        ).toMatchSnapshot();
      });
    });
  });
});
