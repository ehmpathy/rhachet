import { HelpfulError } from 'helpful-errors';

import type { HookDispatchRule } from '@src/domain.objects/HookDispatchRule';
import { getActorsRootDir } from '@src/domain.operations/actor/enrolled/getActorsRootDir';
import { getBrainOndiskDir } from '@src/domain.operations/actor/enrolled/getBrainOndiskDir';
import { asHookDispatchRulesFromManifestText } from '@src/domain.operations/brains/dispatch/asHookDispatchRulesFromManifestText';
import { getHookDispatchManifestPathOfBrainDir } from '@src/domain.operations/brains/dispatch/getHookDispatchManifestPathOfBrainDir';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { withAbsentAsNull } from '@src/infra/withAbsentAsNull';

import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { isMechNamedByHash } from './isMechNamedByHash';

/**
 * .what = the command that a hook's address names by a hash alone; null where no hook installed in that worktree is it,
 *   and for an address that says by itself what it runs
 * .why = a hash leads no one to the hook it is of, and the manifest that a hook runs by has both (F298)
 *
 * .note = every actor's manifest is asked, the worktree's own first: a hook of one clone alone is in that one's
 * .note = one that no init can read tells naught here, and is told of by its own fault
 */
export const getOneMechCallOfAddress = (
  input: { address: string },
  context: { tree: string },
): string | null => {
  const { address } = input;
  if (!isMechNamedByHash({ address })) return null;
  const actorsRoot = getActorsRootDir({ repoPath: context.tree });
  const actors =
    withAbsentAsNull({
      read: () => readdirSync(actorsRoot, { withFileTypes: true }),
    }) ?? [];
  const brainDirs = [
    join(context.tree, '.claude'),
    ...actors.flatMap((one) =>
      one.isDirectory()
        ? [getBrainOndiskDir({ actorDir: join(actorsRoot, one.name) })]
        : [],
    ),
  ];
  for (const brainDir of brainDirs) {
    const rule = getAllRulesOrNone({ brainDir }).find(
      ({ shell }) => shell === address,
    );
    if (rule) return rule.command;
  }
  return null;
};

const getAllRulesOrNone = (input: { brainDir: string }): HookDispatchRule[] => {
  const path = getHookDispatchManifestPathOfBrainDir(input);
  const text = getFileContentOrNull({ path });
  if (text === null) return [];
  try {
    return asHookDispatchRulesFromManifestText({ text, path });
  } catch (error) {
    if (!(error instanceof HelpfulError)) throw error;
    return [];
  }
};
