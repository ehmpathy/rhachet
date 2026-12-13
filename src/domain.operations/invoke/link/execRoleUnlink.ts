import { ConstraintError } from 'helpful-errors';

import type { ContextCli } from '@src/domain.objects/ContextCli';
import { isRoleAlwaysAmbient } from '@src/domain.operations/actor/repo/isRoleAlwaysAmbient';

import { lstatSync, readdirSync, rmSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { isPathWithinGitroot } from './isPathWithinGitroot';

/**
 * .what = unlinks a role from the .agent directory structure
 * .why = inverse of execRoleLink — enables `rhx init --roles -role` to
 *        unenroll a role by removal of its symlink tree
 *
 * .note = removes .agent/repo=$repo/role=$role and everything under it
 *   (symlinks + linked resource dirs). robust to broken symlinks via rmSync.
 * .note = if the parent repo=$repo/ has no other role=* entries after removal,
 *   the whole repo=$repo/ dir is removed too (no orphan empty repo dirs).
 * .note = idempotent — an absent target is a no-op ({ status: 'absent' }).
 * .note = repo=.this roles cannot be unlinked (not package-linked); the record drops them.
 */
export const execRoleUnlink = (
  input: { repo: string; role: string },
  context: ContextCli,
): { status: 'removed' | 'absent' } => {
  // guard: a .this role lives under repo=.this as the repo's own dir, never a link.
  // caller error (the human asked to unlink a .this role) → ConstraintError
  // (exit 2), so callers know a retry will not help — per exit-code semantics
  if (input.repo === '.this')
    throw new ConstraintError('.this roles (repo=.this) cannot be unlinked', {
      repo: input.repo,
      role: input.role,
      hint: isRoleAlwaysAmbient({ slug: input.role })
        ? 'a .this role is no link; `any` is always ambient, and init refuses `-any`'
        : `a .this role is no link; to make it no longer ambient, run: rhx init -${input.role}`,
    });

  // compute the role dir and its parent repo dir
  const agentDir = resolve(context.cwd, '.agent');
  const repoDir = resolve(agentDir, `repo=${input.repo}`);
  const repoRoleDir = resolve(repoDir, `role=${input.role}`);

  // guard: never touch a path outside the repo (defense against traversal). the repo and
  //   role come from the caller, so a slug that escapes the gitroot is the caller's to fix
  if (!isPathWithinGitroot({ path: repoRoleDir }, context))
    throw new ConstraintError('refuse to unlink a path outside the git repo', {
      repo: input.repo,
      role: input.role,
      repoRoleDir,
      gitroot: context.gitroot,
      hint: 'name a role by its plain slugs, e.g. rhx init -<role>; a slug may not hold ../',
    });

  // absent target: no-op (idempotent removal)
  if (!isPathPresent({ path: repoRoleDir })) return { status: 'absent' };

  // remove the role dir and all symlinks/dirs within (force handles broken links)
  rmSync(repoRoleDir, { recursive: true, force: true });

  // clean the parent repo dir once it holds no other role=* entries
  if (!hasDirRoleEntries({ dir: repoDir }))
    rmSync(repoDir, { recursive: true, force: true });

  return { status: 'removed' };
};

/**
 * .what = whether a path is present, a broken symlink included
 * .note = lstat sees a dangle link that a stat would miss; only ENOENT reads as absent,
 *   and any other fault throws
 */
const isPathPresent = (input: { path: string }): boolean =>
  !!lstatSync(input.path, { throwIfNoEntry: false });

/**
 * .what = whether a repo dir still holds a `role=*` entry
 * .note = an absent dir holds none (rmSync with force then no-ops); any other fault throws,
 *   never reads as absent
 */
const hasDirRoleEntries = (input: { dir: string }): boolean => {
  if (!statSync(input.dir, { throwIfNoEntry: false })) return false;
  return readdirSync(input.dir).some((entry) => entry.startsWith('role='));
};
