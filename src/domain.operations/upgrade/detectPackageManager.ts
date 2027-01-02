import { existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = detects package manager based on lock files
 * .why = use pnpm if pnpm-lock.yaml present, npm if package-lock.json present
 *
 * .note = prefers pnpm-lock.yaml over package-lock.json if both exist
 *
 * .note = a read of the lock file alone: it never asks whether pnpm is on PATH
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
