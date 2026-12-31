import { getAllRoleExecutablesBySlug } from '@src/domain.operations/brains/dispatch/getAllRoleExecutablesBySlug';
import { asWordsOfCommand } from '@src/domain.operations/invoke/asWordsOfCommand';
import { getAllFilesFromDir } from '@src/infra/filesystem/getAllFilesFromDir';

import { createHash } from 'node:crypto';
import { existsSync, realpathSync } from 'node:fs';
import { basename, isAbsolute, join, relative } from 'node:path';

/**
 * .what = the one address of a hook that is a plain command, no `rhx` skill
 * .why = it has a budget, strikes, and a quarantine as a skill has (F304), so it needs a name that
 *   stays as its file does: by whichever path the command reaches that file
 *
 * .note = its args are no part of it: two hooks that run one file are one, on two triggs
 * .note = a command that runs no one file of its role is known by a hash of its text, so an edited one
 *   is another
 */
export const asShellAddressOfHook = (input: {
  repo: string;
  role: string;
  command: string;
  repoPath: string;
}): string => {
  const base = `shell://repo=${input.repo}/role=${input.role}`;
  const path = getOnePathRunByCommand(input);
  const file = path ? getOneFileOfRole({ ...input, path }) : null;
  if (file) return `${base}/file=${file}`;
  const hash = createHash('sha256').update(input.command.trim()).digest('hex');
  return `${base}/call=${hash.slice(0, 8)}`;
};

/**
 * .what = the one file a command runs, or null where it runs none, or more
 */
const getOnePathRunByCommand = (input: {
  repo: string;
  role: string;
  command: string;
  repoPath: string;
}): string | null => {
  const { words } = asWordsOfCommand({ command: input.command });
  if (!words) return null;
  const [first = '', second = '', ...rest] =
    words[0] === 'npx' ? words.slice(1) : words;

  // `bash <file>`, or the file itself
  if (first === 'bash') return second.startsWith('-') ? null : second || null;

  // `rhachet run --init <name>`
  if (basename(first) === 'rhachet' && second === 'run') {
    const slug = rest[rest.indexOf('--init') + 1];
    if (!rest.includes('--init') || !slug) return null;
    const [found, ...others] = getAllRoleExecutablesBySlug({
      repoPath: input.repoPath,
      dir: 'inits',
      slug,
      slugRepo: input.repo,
      slugRole: input.role,
    });
    return found && others.length === 0 ? found.path : null;
  }
  return first.includes('/') ? first : null;
};

/**
 * .what = where a file is below its role's dir, or null where it is no file of that role
 */
const getOneFileOfRole = (input: {
  repo: string;
  role: string;
  path: string;
  repoPath: string;
}): string | null => {
  const dir = join(
    input.repoPath,
    '.agent',
    `repo=${input.repo}`,
    `role=${input.role}`,
  );

  // it is reached by the role's own dir
  const path = isAbsolute(input.path)
    ? input.path
    : join(input.repoPath, input.path);
  const below = relative(dir, path);
  if (!below.startsWith('..') && !isAbsolute(below)) return below;

  // or by another path to the same file, as a package's own dir
  if (!existsSync(path) || !existsSync(dir)) return null;
  const real = realpathSync(path);
  const same = getAllFilesFromDir({ dir }).find(
    (file) => basename(file) === basename(path) && realpathSync(file) === real,
  );
  return same ? relative(dir, same) : null;
};
