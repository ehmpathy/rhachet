import { asWordsOfCommand } from '@src/domain.operations/invoke/asWordsOfCommand';
import { getOneTailAfterBin } from '@src/domain.operations/invoke/getOneTailAfterBin';
import { getAllDirEntriesOrNone } from '@src/infra/filesystem/getAllDirEntriesOrNone';
import { getFileStatOrNull } from '@src/infra/filesystem/getFileStatOrNull';
import { isErrnoEnoent } from '@src/infra/filesystem/isErrnoEnoent';

import { realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path';
import type { MechCureAsk } from './asMechCureAsk';
import type { MechCure } from './getAllMechCures';

/**
 * .what = whether a tool call is one of the cures that are open: it only lifts, looks, snoozes, or mends
 * .why = our denial is lifted for such a call, and for no other. a clone that a broken guard denies each
 *   tool can then mend it by itself (F198)
 *
 * .note = a command is a cure as a whole call by itself: what a shell would do more with is refused, by the
 *   reader that a trigg's call has. so no `&&` and no pipe ever rides along
 * .note = a path is judged by where it leads, each link followed. so no link in a role's dir opens a file
 *   outside it. one that leads nowhere is no cure: a write through it would land where it points
 */
export const isMechCureCall = (
  input: { ask: MechCureAsk; cures: MechCure[] },
  context: { gitroot: string },
): boolean => {
  const { ask, cures } = input;
  const gitroot = realpathSync(context.gitroot);
  if (ask.kind === 'command') {
    const { words } = asWordsOfCommand({ command: ask.command });
    const cwd = asPathRealOrNull({ path: ask.cwd });
    return (
      words !== null &&
      cwd !== null &&
      cures.some((cure) => isCommandOfCure({ words, cwd, cure, gitroot }))
    );
  }

  // a `..` after a link is one dir to the kernel, and another to whoever reads the letters
  if (ask.path.split(sep).includes('..')) return false;
  const path = asPathRealOrNull({
    path: isAbsolute(ask.path) ? ask.path : join(ask.cwd, ask.path),
  });
  if (path === null) return false;
  return cures.some((cure) => {
    if (cure.kind === 'actors-file')
      return path === join(gitroot, '.agent/actors.yml');
    if (cure.kind !== ask.kind) return false;
    return cure.below.some((below) =>
      getAllRootsOf({ below, gitroot, of: cure.kind }).some((root) =>
        isWithin({ path, root }),
      ),
    );
  });
};

const VERBS = ['get', 'del', 'snooze'];

const isCommandOfCure = (input: {
  words: string[];
  cwd: string;
  cure: MechCure;
  gitroot: string;
}): boolean => {
  const { words, cwd, cure, gitroot } = input;

  // an install in another dir would run that one's own steps
  if (cure.kind === 'install')
    return words.join(' ') === cure.command && cwd === gitroot;
  const tail =
    getOneTailAfterBin({ words, bin: 'rhx' }) ??
    getOneTailAfterBin({ words, bin: 'rhachet' });
  if (!tail) return false;
  const isHere = isWithin({ path: cwd, root: gitroot });
  if (cure.kind === 'init')
    return isHere && ['init', 'init --hooks'].includes(tail.join(' '));
  if (cure.kind !== 'verb') return false;

  // by `npx` or by a path, it is whichever program that dir has by the name
  if (!isHere && !['rhx', 'rhachet'].includes(words[0] ?? '')) return false;
  const [roles, mech, noun = '', verb = ''] = tail;
  return (
    roles === 'roles' &&
    mech === 'mech' &&
    (noun === 'cost' || (noun === 'quarantine' && VERBS.includes(verb)))
  );
};

/**
 * .what = the real paths that a file has to be in, for one path of a cure
 *
 * .note = a write is by the path itself, so a dir that a link put there is never written through. a role of
 *   a package is links alone, each to a part of that package, so a read goes by where those lead
 */
const getAllRootsOf = (input: {
  below: string;
  gitroot: string;
  of: 'read' | 'write';
}): string[] => {
  const own = join(input.gitroot, input.below);
  const isOfRepo = /^\.agent\/(repo=\.(this|mods)\/|budget\.)/.test(
    input.below,
  );
  if (input.of === 'write' || isOfRepo) return [own];
  return [
    own,
    ...getAllDirEntriesOrNone({ dir: own }).flatMap(
      (name) => asPathRealOrNull({ path: join(own, name) }) ?? [],
    ),
  ];
};

const isWithin = (input: { path: string; root: string }): boolean => {
  const from = relative(input.root, input.path);
  return from === '' || (from !== '..' && !from.startsWith(`..${sep}`));
};

/**
 * .what = where a path leads, each link followed; for one that is not there yet, by its nearest dir; null
 *   for one that leads nowhere, or can't be followed
 */
const asPathRealOrNull = (input: { path: string }): string | null => {
  try {
    return realpathSync(input.path);
  } catch (error) {
    if (!isErrnoEnoent(error)) return null;
    if (getFileStatOrNull(input) !== null) return null;
    const above = asPathRealOrNull({ path: dirname(input.path) });
    return above === null ? null : join(above, basename(input.path));
  }
};
