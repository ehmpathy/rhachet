import type { ContextCli } from '@src/domain.objects/ContextCli';
import { delRoleKindDir } from '@src/domain.operations/mods/delRoleKindDir';
import { setRoleKindDirSwapped } from '@src/domain.operations/mods/setRoleKindDirSwapped';
import { getOneFileNotLinkUnder } from '@src/infra/filesystem/getOneFileNotLinkUnder';
import { setLinkInPlace } from '@src/infra/filesystem/setLinkInPlace';

import { existsSync, lstatSync, mkdirSync, readdirSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import type { LinkResult } from './findsertFile';
import { getFileCountOfDir } from './getFileCountOfDir';
import { isPathWithinGitroot } from './isPathWithinGitroot';
import { setDirReadonlyExecutable } from './setDirReadonlyExecutable';

export type SymlinkResourceResult = {
  fileCount: number;
  results: LinkResult[];
};

/**
 * .what = whether a path is a dir itself, and no link to one
 */
const isDirItself = (input: { path: string }): boolean =>
  lstatSync(input.path, { throwIfNoEntry: false })?.isDirectory() === true;

/**
 * .what = one source dir, linked at its place
 * .why = the two forms below, one source and many, make each link the same way
 *
 * 🔴 .note = a regular file at or under the place is content no link made, which a human placed;
 *   it is kept, never removed. the render then names it as a fault of the view, with its fix
 * .note = a link that leads there already is left as it is, its source's modes too
 */
const linkSourceToTarget = (
  input: { source: string; path: string },
  context: ContextCli,
): { fileCount: number; result: LinkResult } => {
  const { source, path } = input;
  const pathRel = relative(context.cwd, path);
  if (getOneFileNotLinkUnder({ path }))
    return { fileCount: 0, result: { path: pathRel, status: 'unchanged' } };

  // a dir of links gives way by a swap; aught else by a rename
  mkdirSync(dirname(path), { recursive: true });
  const link = {
    target: relative(dirname(path), source),
    kind: 'dir' as const,
  };
  const status = ((): LinkResult['status'] => {
    if (!isDirItself({ path })) return setLinkInPlace({ path, ...link }).status;
    setRoleKindDirSwapped({
      kindDir: path,
      build: ({ dir }) => {
        setLinkInPlace({ path: dir, ...link });
      },
    });
    return 'updated';
  })();

  // a source within the git root stays writable, such as one of a repo that links itself
  if (status !== 'unchanged' && !isPathWithinGitroot({ path: source }, context))
    setDirReadonlyExecutable({ dir: source });

  return {
    fileCount: getFileCountOfDir({ dir: source }),
    result: { path: pathRel, status },
  };
};

/**
 * .what = many source dirs, each linked by its name within one dir
 */
const linkSourcesWithinTarget = (
  input: { sources: string[]; names: string[]; targetDir: string },
  context: ContextCli,
): SymlinkResourceResult => {
  const { sources, names, targetDir } = input;

  // the place is one link so far, to the lone dir a role had: a dir of links takes it whole.
  //   to link within it would write into the package that it leads to
  const isLinkSoFar = lstatSync(targetDir, {
    throwIfNoEntry: false,
  })?.isSymbolicLink();
  if (isLinkSoFar && sources.length > 0)
    setRoleKindDirSwapped({
      kindDir: targetDir,
      build: ({ dir }) => {
        mkdirSync(dir, { recursive: true });
        for (const source of sources)
          setLinkInPlace({
            path: join(dir, basename(source)),
            target: relative(targetDir, source),
            kind: 'dir',
          });
      },
    });

  // a link the role names no more leaves; a file a human placed stays
  const removed = isDirItself({ path: targetDir })
    ? readdirSync(targetDir).flatMap((entry): LinkResult[] => {
        const path = join(targetDir, entry);
        if (names.includes(entry) || getOneFileNotLinkUnder({ path }))
          return [];
        delRoleKindDir({ kindDir: path });
        return [{ path: relative(context.cwd, path), status: 'removed' }];
      })
    : [];

  // each source, by its name; those the swap just made are new, though they lead there already
  const linked = sources.flatMap((source) => {
    const { fileCount, result } = linkSourceToTarget(
      { source, path: join(targetDir, basename(source)) },
      context,
    );
    return [
      {
        fileCount,
        result: isLinkSoFar
          ? { path: result.path, status: 'created' as const }
          : result,
      },
    ];
  });
  return {
    fileCount: linked.reduce((sum, one) => sum + one.fileCount, 0),
    results: [...removed, ...linked.flatMap((one) => [one.result])],
  };
};

/**
 * .what = creates symlinks for resource directories to a target directory
 * .why = enables role resources (briefs, skills, etc.) to be linked from node_modules or other sources
 * .how =
 *   - single { uri: string }: symlinks the source dir directly as the target dir
 *   - array { uri: string }[]: removes deprecated symlinks, then symlinks each dir within target
 *   - returns count of leaf files and link results
 *
 * .note = never called on a modded role's kind dir, which is no place of a link (`execRoleLink`)
 */
export const symlinkResourceDirectories = (
  input: {
    sourceDirs: { uri: string } | Array<{ uri: string }>;
    targetDir: string;
  },
  context: ContextCli,
): SymlinkResourceResult => {
  const { sourceDirs, targetDir } = input;

  // one source: the link is the target dir itself
  if (!Array.isArray(sourceDirs)) {
    const source = resolve(context.cwd, sourceDirs.uri);
    if (!existsSync(source)) return { fileCount: 0, results: [] };
    const linked = linkSourceToTarget({ source, path: targetDir }, context);
    return { fileCount: linked.fileCount, results: [linked.result] };
  }

  // many: each is an entry of it
  return linkSourcesWithinTarget(
    {
      sources: sourceDirs
        .flatMap(({ uri }) => [resolve(context.cwd, uri)])
        .filter((source) => existsSync(source)),
      names: sourceDirs.flatMap(({ uri }) => [basename(uri)]),
      targetDir,
    },
    context,
  );
};
