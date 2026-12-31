import type { ContextCli } from '@src/domain.objects/ContextCli';

import { assertNpmInstallSucceeded } from './assertNpmInstallSucceeded';
import { detectPackageManager } from './detectPackageManager';
import {
  execNpmInstall,
  type NpmInstallLifecycleHooks,
} from './execNpmInstall';
import type { spawnNpmInstall } from './spawnNpmInstall';

/**
 * .what = executes local package install for packages at latest version
 * .why = enables upgrade of rhachet and role packages in project
 *
 * .note = appends @latest to each package name
 * .note = detects pnpm vs npm via lock file presence
 *
 * .note = the run, the replay, and the classification all belong to `execNpmInstall`; the
 *   three-row read of the outcome, and the throw it may raise, belong to
 *   `assertNpmInstallSucceeded`. the global target shares both. this operation owns only
 *   what is local-specific: which package manager the project's own lock file implies
 */
export const execNpmInstallLocal = (
  input: {
    packages: string[];
    /**
     * .what = whether to run the lifecycle hooks the installed packages declare
     * .why  = passed THROUGH, never chosen here. this operation knows which package
     *   manager the lock file implies; it does not know what is in `packages`, so it is
     *   the wrong owner for a per-dependency-class trade
     *   (see `NpmInstallLifecycleHooks`)
     */
    lifecycleHooks: NpmInstallLifecycleHooks;
  },
  context: ContextCli,
  options?: {
    /**
     * .what = the lockfile read this operation composes
     * .why = a REAL `existsSync` is a filesystem boundary, so a unit row that drives it must
     *   either cross that boundary or `jest.mock('node:fs')` — and the second is the mock
     *   antipattern (`rule.forbid.unit.remote-boundaries`). the seam lets the composition be
     *   proven with a typed fake, while the real read is exercised at the integration tier.
     */
    detect?: typeof detectPackageManager;

    /**
     * .what = the install communicator, handed through to `execNpmInstall`
     * .why = same reason, one layer down — see `execNpmInstall`'s own `spawn` option
     */
    spawn?: typeof spawnNpmInstall;
  },
): void => {
  // handle empty input
  if (input.packages.length === 0) return;

  // detect package manager
  const detect = options?.detect ?? detectPackageManager;
  const pm = detect({ cwd: context.cwd });

  // build package list with @latest
  const packagesLatest = input.packages.map((p) => `${p}@latest`);

  const outcome = execNpmInstall(
    {
      packageManager: pm,
      target: 'local',
      packagesLatest,
      lifecycleHooks: input.lifecycleHooks,
      cwd: context.cwd,
    },
    { spawn: options?.spawn },
  );

  // throws on a cause it cannot absolve; returns on a clean exit or an absolved build gate
  assertNpmInstallSucceeded({
    outcome,
    target: 'local',
    packageManager: pm,
    packages: input.packages,
  });
};
