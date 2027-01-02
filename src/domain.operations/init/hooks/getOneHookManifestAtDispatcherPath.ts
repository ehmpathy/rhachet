import { ConstraintError } from 'helpful-errors';

import { getBrainOndiskDir } from '@src/domain.operations/actor/enrolled/getBrainOndiskDir';
import { getOneRepoActorOndiskDir } from '@src/domain.operations/actor/enrolled/getOneRepoActorOndiskDir';
import { HOOK_DISPATCH } from '@src/domain.operations/brains/dispatch/constants';

import { existsSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * .what = read the manifest back at the path the dispatcher reads, `.claude/hooks.dispatch.manifest`,
 *         and fail loud, with both paths, if the init wrote it where that path does not lead
 * .why = the init writes the manifest into the repo actor's brain dir, and the settings hand the
 *        dispatcher `.claude/hooks.dispatch.manifest`. a `.claude` that is gone, or that leads to a
 *        dir with no manifest, leaves the init at exit 0 and the refusal at each call, with no
 *        word of why
 *
 * .note = a repo actor dir with no manifest written is no fault: no role declared a hook, so the
 *         settings hand the dispatcher naught, and the op returns null
 * .note = `existsSync` follows the link, so a dangle reads as absent
 */
export const getOneHookManifestAtDispatcherPath = (input: {
  repoPath: string;
}): { path: string } | null => {
  const manifestWritten = join(
    getBrainOndiskDir({
      actorDir: getOneRepoActorOndiskDir({ repoPath: input.repoPath }),
    }),
    HOOK_DISPATCH.manifest,
  );
  if (!existsSync(manifestWritten)) return null;

  const manifestReached = join(
    input.repoPath,
    '.claude',
    HOOK_DISPATCH.manifest,
  );
  if (existsSync(manifestReached))
    return { path: relative(input.repoPath, manifestReached) };

  throw new ConstraintError(
    'hook dispatch manifest is not at the path the dispatcher reads',
    {
      written: relative(input.repoPath, manifestWritten),
      reached: relative(input.repoPath, manifestReached),
      hint: 'remove `.claude` (it leads somewhere else), then rerun `npx rhx init --hooks`',
    },
  );
};
