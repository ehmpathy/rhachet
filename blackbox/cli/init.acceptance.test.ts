import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { given, then, useBeforeAll, when } from 'test-fns';

import { genTestTempRepo } from '@/blackbox/.test/infra/genTestTempRepo';
import { asSnapshotSafe, invokeRhachetCliBinary } from '@/blackbox/.test/infra/invokeRhachetCliBinary';

describe('rhachet init', () => {
  given('[case1] repo without rhachet.use.ts and without rhachet-roles packages', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'without-roles-packages' }),
    );

    when('[t0] init --roles mechanic', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['init', '--roles', 'mechanic'],
          cwd: repo.path,
          logOnError: false,
        }),
      );

      then('exits with non-zero status', () => {
        expect(result.status).not.toEqual(0);
      });

      then('stderr contains error about no packages found', () => {
        expect(result.stderr).toContain('no rhachet-roles');
      });
    });
  });

  given('[case2] repo with broken roles package and valid roles package', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'with-broken-roles-package' }),
    );

    when('[t0] init --roles tester (skips broken package)', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['init', '--roles', 'tester'],
          cwd: repo.path,
          logOnError: false,
        }),
      );

      then('exits 0, since one broken package stops no init', () => {
        expect(result.status).toEqual(0);
      });

      then('stdout reports broken package error', () => {
        expect(result.stdout).toContain('package(s) failed to load');
        expect(result.stdout).toContain('broken');
        expect(result.stdout).toContain('rhachet.repo.yml not found');
      });

      then('stdout contains role link message for tester', () => {
        expect(result.stdout).toContain('repo=test/role=tester');
      });

      then('stdout shows 1 role linked', () => {
        expect(result.stdout).toContain('1 role(s) linked');
      });

      then('stdout shows total errors', () => {
        expect(result.stdout).toContain('error(s) occurred');
        expect(asSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case3] repo with broken import package (has manifest, broken import)', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'with-broken-import-package' }),
    );

    when('[t0] init --roles broken (role link succeeds via manifest)', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['init', '--roles', 'broken'],
          cwd: repo.path,
          logOnError: false,
        }),
      );

      then('exits with status 0 (manifest-based, no import)', () => {
        expect(result.status).toEqual(0);
      });

      then('stdout shows role linked', () => {
        expect(result.stdout).toContain('1 role(s) linked');
        expect(asSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] init --roles broken --hooks (hooks flow imports and fails)', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['init', '--roles', 'broken', '--hooks'],
          cwd: repo.path,
          logOnError: false,
        }),
      );

      then('exits with status 0 (a package that will not load blocks no init)', () => {
        expect(result.status).toEqual(0);
      });

      then('stdout says its hooks were left alone, and names the fix', () => {
        expect(result.stdout).toContain(
          'hooks left as they were = broken-import/broken',
        );
        expect(result.stdout).toContain(
          'solve = rhx upgrade --roles broken-import/broken',
        );
      });

      then('stdout reports hook discovery error loud and proud', () => {
        expect(result.stdout).toContain('hook discovery error');
        expect(result.stdout).toContain('broken-import');
        expect(result.stdout).toContain('nonexistent-package');
      });

      then('stdout shows no roles with hooks (error prevented load)', () => {
        expect(result.stdout).toContain('no roles with hooks found');
        expect(asSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case4] repo with rhachet-roles packages installed', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'with-roles-packages' }),
    );

    when('[t0] init --roles tester', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['init', '--roles', 'tester'],
          cwd: repo.path,
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('stdout contains role link message', () => {
        expect(result.stdout).toContain('init 1 role');
      });

      then('stdout contains role path in output', () => {
        expect(result.stdout).toContain('repo=test/role=tester');
      });

      then('stdout shows roles linked and initialized', () => {
        expect(result.stdout).toContain('1 role(s) linked');
        expect(result.stdout).toContain('1 role(s) initialized');
      });

      then('full stdout matches snapshot', () => {
        expect(asSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] init without --roles flag, in a repo that links no role yet', () => {
      // a repo of its own: where `[t0]` linked a role, a bare init syncs it and prints no usage
      const repoBare = useBeforeAll(async () =>
        genTestTempRepo({ fixture: 'with-roles-packages' }),
      );
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['init'],
          cwd: repoBare.path,
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('stdout contains usage instructions', () => {
        expect(result.stdout).toContain('--roles');
      });

      then('stdout lists available roles', () => {
        expect(result.stdout).toContain('tester');
      });

      then('the whole screen is as a person reads it', () => {
        expect(asSnapshotSafe(result.stdout)).toMatchSnapshot();
      });
    });
  });

  given('[case5] --prep flag behavior', () => {
    when('[t0] --prep without --roles', () => {
      const repo = useBeforeAll(async () =>
        genTestTempRepo({ fixture: 'with-roles-packages' }),
      );

      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['init', '--prep'],
          cwd: repo.path,
          logOnError: false,
        }),
      );

      then('exits with non-zero status', () => {
        expect(result.status).not.toEqual(0);
      });

      then('stderr contains error about --prep requires --roles', () => {
        expect(result.stderr).toContain('--prep requires --roles');
        expect(asSnapshotSafe(result.stderr)).toMatchSnapshot();
      });
    });

    when('[t1] --prep --roles tester (no hooks)', () => {
      const repo = useBeforeAll(async () =>
        genTestTempRepo({ fixture: 'with-roles-packages' }),
      );

      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['init', '--prep', '--roles', 'tester'],
          cwd: repo.path,
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('stdout contains persist prepare entries message', () => {
        expect(result.stdout).toContain('persist prepare entries');
      });

      then('package.json has prepare:rhachet without --hooks', () => {
        const pkgPath = join(repo.path, 'package.json');
        const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'));
        expect(pkg.scripts['prepare:rhachet']).toEqual(
          'rhachet init --roles tester',
        );
      });

      then('package.json has prepare entry', () => {
        const pkgPath = join(repo.path, 'package.json');
        const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'));
        expect(pkg.scripts.prepare).toEqual('npm run prepare:rhachet');
      });
    });

    when('[t2] --prep --hooks --roles tester', () => {
      const repo = useBeforeAll(async () =>
        genTestTempRepo({ fixture: 'with-roles-packages' }),
      );

      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['init', '--prep', '--hooks', '--roles', 'tester'],
          cwd: repo.path,
          logOnError: false, // hook discovery fails on test fixture, but --prep still works
        }),
      );

      then('package.json has prepare:rhachet with no --hooks, since every init installs them', () => {
        const pkgPath = join(repo.path, 'package.json');
        const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'));
        expect(pkg.scripts['prepare:rhachet']).toEqual(
          'rhachet init --roles tester',
        );
      });

      then('stdout shows prepare entries persisted', () => {
        expect(result.stdout).toContain('persist prepare entries');
        expect(result.stdout).toContain('[created]');
      });
    });

    when('[t3] --prep with extant prepare entry', () => {
      const repo = useBeforeAll(async () =>
        genTestTempRepo({ fixture: 'with-roles-packages' }),
      );

      // setup: write package.json with extant prepare entry
      beforeAll(async () => {
        const pkgPath = join(repo.path, 'package.json');
        const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'));
        pkg.scripts = { prepare: 'husky install' };
        const { writeFileSync } = await import('node:fs');
        writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
      });

      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['init', '--prep', '--roles', 'tester'],
          cwd: repo.path,
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('package.json prepare appends npm run prepare:rhachet', () => {
        const pkgPath = join(repo.path, 'package.json');
        const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'));
        expect(pkg.scripts.prepare).toEqual(
          'husky install && npm run prepare:rhachet',
        );
      });

      then('stdout shows appended effect', () => {
        expect(result.stdout).toContain('[appended]');
      });
    });

    when('[t4] --prep idempotent (prepare already has rhachet)', () => {
      const repo = useBeforeAll(async () =>
        genTestTempRepo({ fixture: 'with-roles-packages' }),
      );

      // setup: write package.json with extant prepare:rhachet
      beforeAll(async () => {
        const pkgPath = join(repo.path, 'package.json');
        const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'));
        pkg.scripts = {
          'prepare:rhachet': 'rhachet init --roles tester',
          prepare: 'husky install && npm run prepare:rhachet',
        };
        const { writeFileSync } = await import('node:fs');
        writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
      });

      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['init', '--prep', '--roles', 'tester'],
          cwd: repo.path,
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('package.json prepare unchanged (no duplicate)', () => {
        const pkgPath = join(repo.path, 'package.json');
        const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'));
        expect(pkg.scripts.prepare).toEqual(
          'husky install && npm run prepare:rhachet',
        );
      });

      then('stdout shows found effect (idempotent)', () => {
        expect(result.stdout).toContain('[found]');
      });
    });
  });
});
