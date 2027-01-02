import { getBrainOndiskDir } from '@src/domain.operations/actor/enrolled/getBrainOndiskDir';
import { getOneRepoActorOndiskDir } from '@src/domain.operations/actor/enrolled/getOneRepoActorOndiskDir';
import { CLAUDE_SETTINGS_FILENAMES } from '@src/domain.operations/brains/claudeCodeSettings';
import { withRepoMutex } from '@src/infra/lock/withRepoMutex';
import { setFileAtomic } from '@src/infra/setFileAtomic';

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { asKeysAbsent } from './asKeysAbsent';

/**
 * .what = the repo actor's `settings.of.repo.json`, repaired where it does not parse
 * .why = a settings file with merge conflict lines, or another fault, does not parse: claude shows
 *        a Settings Error dialog, or in `-p` skips the file, its hooks and its permissions with it,
 *        and the hook sync cannot read it, so no init could cure it
 *
 * .note = the file is replaced by git's stage 2 (`git show :2:<path>`, the side `-merge` keeps)
 *         where that parses, else by `{}`; the hook sync then writes the hooks anew from the roles
 * .note = `keysLost` names each top-level key of stage 3 that the chosen content lacks, so a
 *         hand-added key is named, never dropped in silence. with no side git kept that parses
 *         (`source` = `EMPTY`), the keys the file had are not known, and the report says so
 * .note = a file that is absent or that parses is left as it is
 */
export const genRepoActorSettingsRepaired = async (input: {
  repoPath: string;
}): Promise<
  | { effect: 'FOUND' }
  | {
      effect: 'REPAIRED';
      path: string;
      pathKept: string;
      source: 'STAGE_2' | 'EMPTY';
      keysLost: string[];
    }
> => {
  const path = join(
    getBrainOndiskDir({
      actorDir: getOneRepoActorOndiskDir({ repoPath: input.repoPath }),
    }),
    CLAUDE_SETTINGS_FILENAMES.repo,
  );
  return withRepoMutex({ repoPath: input.repoPath, path }, async () => {
    if (!existsSync(path)) return { effect: 'FOUND' as const };
    const textReplaced = readFileSync(path, 'utf8');
    if (asParsedOrNull({ content: textReplaced }) !== null)
      return { effect: 'FOUND' as const };

    // the side git kept, if it parses; else empty
    const pathRel = relative(input.repoPath, path);
    const stage2 = asParsedOrNull({
      content: getOneStageOrNull({
        repoPath: input.repoPath,
        pathRel,
        stage: 2,
      }),
    });
    const stage3 = asParsedOrNull({
      content: getOneStageOrNull({
        repoPath: input.repoPath,
        pathRel,
        stage: 3,
      }),
    });
    const chosen = stage2 ?? {};

    // keep the text it replaces beside it, so a hand-added key can be read back and re-added
    const pathKept = `${path}.unparsed`;
    setFileAtomic({ path: pathKept, content: textReplaced });
    setFileAtomic({ path, content: `${JSON.stringify(chosen, null, 2)}\n` });

    return {
      effect: 'REPAIRED' as const,
      path: pathRel,
      pathKept: relative(input.repoPath, pathKept),
      source: stage2 === null ? ('EMPTY' as const) : ('STAGE_2' as const),
      keysLost: asKeysAbsent({ before: stage3 ?? {}, after: chosen }),
    };
  });
};

/**
 * .what = the content of one merge stage of a path, or null where git names no such stage
 * .why = a path outside a merge has no stage, and that is no fault; any other git fault (git
 *        absent, a dir that is no repo) must surface, so the unmerged list is read first and a
 *        stage that the list names is read with no allowlist
 */
const getOneStageOrNull = (input: {
  repoPath: string;
  pathRel: string;
  stage: 2 | 3;
}): string | null => {
  const unmerged = execFileSync(
    'git',
    ['ls-files', '--unmerged', '--', input.pathRel],
    { cwd: input.repoPath, stdio: ['ignore', 'pipe', 'pipe'] },
  ).toString('utf8');
  if (!isStageNamed({ unmerged, stage: input.stage })) return null;
  return execFileSync('git', ['show', `:${input.stage}:${input.pathRel}`], {
    cwd: input.repoPath,
    stdio: ['ignore', 'pipe', 'pipe'],
  }).toString('utf8');
};

/**
 * .what = whether the output of `git ls-files --unmerged` names the stage
 * .why = each line reads `<mode> <sha> <stage>\t<path>`; the stage is the third field
 */
const isStageNamed = (input: { unmerged: string; stage: 2 | 3 }): boolean =>
  input.unmerged
    .split('\n')
    .some((line) => line.split(/\s+/)[2] === String(input.stage));

/**
 * .what = whether a value is a plain object, with string keys
 * .why = a json text may parse to an array, a number or null, and none of those is a settings file
 */
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * .what = the object a json text parses to, or null where it does not parse to an object
 * .why = a settings file that parses to any value but an object is as broken as one that does not
 *        parse, and only a syntax fault is the absence this op allows; each other fault surfaces
 */
const asParsedOrNull = (input: {
  content: string | null;
}): Record<string, unknown> | null => {
  if (input.content === null) return null;
  try {
    const parsed: unknown = JSON.parse(input.content);
    return isRecord(parsed) ? parsed : null;
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
};
