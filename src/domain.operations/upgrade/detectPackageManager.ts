import { existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = detects package manager based on lock files
 * .why = use pnpm if pnpm-lock.yaml present, npm if package-lock.json present
 *
 * .note = prefers pnpm-lock.yaml over package-lock.json if both exist
 *
 * ⚠️ a LOCKFILE read, deliberately — where the global target runs `getPnpmPresence`, a live
 *   probe with three answers, a bound, and a retry. a `pnpm-lock.yaml` in the project is direct
 *   evidence pnpm produced this tree, so the answer is on disk already. the global target has no
 *   such artifact, so only a live PATH read can answer there.
 *
 * 🚨 the cost, stated: a lockfile present with pnpm absent or wedged on PATH gets no
 *   `unreadable` notice. it falls to `asNpmInstallFailureKind`'s `unclassified` case, which
 *   is honest but coarser than what the global target surfaces.
 */
export const detectPackageManager = (input: {
  cwd: string;
}): 'pnpm' | 'npm' => {
  const hasPnpmLock = existsSync(join(input.cwd, 'pnpm-lock.yaml'));
  const hasNpmLock = existsSync(join(input.cwd, 'package-lock.json'));

  // prefer pnpm if its lock file exists
  if (hasPnpmLock) return 'pnpm';

  // fallback to npm if its lock file exists
  if (hasNpmLock) return 'npm';

  // default to pnpm if no lock file found
  return 'pnpm';
};
