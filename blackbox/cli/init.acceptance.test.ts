import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { given, then, useBeforeAll, when } from 'test-fns';

import { genTestTempRepo } from '@/blackbox/.test/infra/genTestTempRepo';
import {
  asSnapshotSafe,
  invokeRhachetCliBinary,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';

/**
 * .what = an init run's status and both streams, masked for a snapshot
 * .why = a snapshot of the whole output shows a reviewer what a human sees, error or not,
 *        and catches drift a partial match lets slip; the temp repo path is masked
 */
const asRunSnapshot = (result: {
  status: number | null;
  stdout: string;
  stderr: string;
}) => ({
  status: result.status,
  stdout: asSnapshotSafe(result.stdout),
  stderr: asSnapshotSafe(result.stderr),
});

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

      then('stderr names the fix, a roles package to install', () => {
        expect(result.stderr).toContain('suggestion');
        expect(result.stderr).toContain('rhachet-roles-ehmpathy');
      });

      then('the output matches its snapshot', () => {
        expect(asRunSnapshot(result)).toMatchSnapshot();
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

      then('exits with non-zero status (package error)', () => {
        expect(result.status).not.toEqual(0);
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
      });

      then('the output matches its snapshot', () => {
        expect(asRunSnapshot(result)).toMatchSnapshot();
      });
    });
  });

  given('[case3] repo with broken import package (has manifest, broken import)', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'with-broken-import-package' }),
    );

    when('[t0] init --roles broken (link via manifest, hook sync imports)', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['init', '--roles', 'broken'],
          cwd: repo.path,
          logOnError: false,
        }),
      );

      then('stdout shows role linked (the link reads the manifest alone)', () => {
        expect(result.stdout).toContain('1 role(s) linked');
      });

      then('exits with status 1, since every init syncs hooks (F15)', () => {
        expect(result.status).toEqual(1);
      });

      then('stdout names the hook discovery error', () => {
        expect(result.stdout).toContain('hook discovery error');
        expect(result.stdout).toContain('broken-import');
      });

      then('the output matches its snapshot', () => {
        expect(asRunSnapshot(result)).toMatchSnapshot();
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

      then('exits with non-zero status (hook errors propagate)', () => {
        expect(result.status).not.toEqual(0);
      });

      then('stdout reports hook discovery error loud and proud', () => {
        expect(result.stdout).toContain('hook discovery error');
        expect(result.stdout).toContain('broken-import');
        expect(result.stdout).toContain('nonexistent-package');
      });

      then('no calm all-clear follows the fault — the faulted role may carry hooks', () => {
        expect(result.stdout).not.toContain('no roles with hooks found');
      });

      then('the output matches its snapshot', () => {
        expect(asRunSnapshot(result)).toMatchSnapshot();
      });
    });

    when('[t2] the bare `rhachet init` that `prepare:rhachet` runs (F15)', () => {
      // .note = a bare init syncs hooks too (case=8), so a broken hook import in one package now
      //   fails the install that runs it; this locks what that teammate sees
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({ args: ['init'], cwd: repo.path, logOnError: false }),
      );

      then('exits with status 1, a malfunction in the package', () => {
        expect(result.status).toEqual(1);
      });

      then('stdout names the package whose import broke', () => {
        expect(result.stdout).toContain('hook discovery error');
        expect(result.stdout).toContain('broken-import');
      });

      then('the output matches its snapshot', () => {
        expect(asRunSnapshot(result)).toMatchSnapshot();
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
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t1] init without --roles flag, after tester was recorded', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['init'],
          cwd: repo.path,
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('the record still names tester (a bare init applies no delta)', () => {
        const record = JSON.parse(
          readFileSync(
            join(repo.path, '.agent/.actors/actor.via.repo=ambient/actor.json'),
            'utf-8',
          ),
        );
        expect(record.roles).toContain('tester');
      });

      then('stdout shows no usage instructions (the record has a package role)', () => {
        expect(result.stdout).not.toContain('usage: rhachet init --roles');
      });

      then('the output matches its snapshot', () => {
        expect(asRunSnapshot(result)).toMatchSnapshot();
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
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('package.json has prepare:rhachet as a bare init', () => {
        const pkgPath = join(repo.path, 'package.json');
        const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'));
        expect(pkg.scripts['prepare:rhachet']).toEqual('rhachet init');
      });

      then('the output matches its snapshot', () => {
        expect(asRunSnapshot(result)).toMatchSnapshot();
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

      then('package.json has prepare:rhachet as a bare init (S7)', () => {
        const pkgPath = join(repo.path, 'package.json');
        const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'));
        expect(pkg.scripts['prepare:rhachet']).toEqual('rhachet init');
      });

      then('package.json has prepare entry', () => {
        const pkgPath = join(repo.path, 'package.json');
        const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'));
        expect(pkg.scripts.prepare).toEqual('npm run prepare:rhachet');
      });

      then('the output matches its snapshot', () => {
        expect(asRunSnapshot(result)).toMatchSnapshot();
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
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('package.json has prepare:rhachet as a bare init, no --hooks', () => {
        const pkgPath = join(repo.path, 'package.json');
        const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'));
        expect(pkg.scripts['prepare:rhachet']).toEqual('rhachet init');
      });

      then('stdout shows prepare entries persisted', () => {
        expect(result.stdout).toContain('persist prepare entries');
        expect(result.stdout).toContain('[created]');
      });

      then('the output matches its snapshot', () => {
        expect(asRunSnapshot(result)).toMatchSnapshot();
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

      then('the output matches its snapshot', () => {
        expect(asRunSnapshot(result)).toMatchSnapshot();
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

      then('package.json prepare:rhachet is rewritten to a bare init', () => {
        const pkgPath = join(repo.path, 'package.json');
        const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'));
        expect(pkg.scripts['prepare:rhachet']).toEqual('rhachet init');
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

      then('the output matches its snapshot', () => {
        expect(asRunSnapshot(result)).toMatchSnapshot();
      });
    });
  });

  given('[case6] a fresh repo with role packages installed, none yet linked', () => {
    const repo = useBeforeAll(async () =>
      genTestTempRepo({ fixture: 'with-roles-packages' }),
    );

    when('[t0] a bare init, no flag', () => {
      const result = useBeforeAll(async () =>
        invokeRhachetCliBinary({
          args: ['init'],
          cwd: repo.path,
        }),
      );

      then('exits with status 0', () => {
        expect(result.status).toEqual(0);
      });

      then('the record names no package role', () => {
        const record = JSON.parse(
          readFileSync(
            join(repo.path, '.agent/.actors/actor.via.repo=ambient/actor.json'),
            'utf-8',
          ),
        );
        expect(record.roles).not.toContain('tester');
      });

      then('stdout shows how to add a role (the record has no package role)', () => {
        expect(result.stdout).toContain('usage: rhachet init --roles');
        expect(result.stdout).toContain('tester');
      });

      then('the output matches its snapshot', () => {
        expect(asRunSnapshot(result)).toMatchSnapshot();
      });
    });
  });
});
