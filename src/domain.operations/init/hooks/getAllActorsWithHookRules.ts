import { HelpfulError } from 'helpful-errors';

import type { ActorOndisk } from '@src/domain.objects/ActorOndisk';
import { getActorOndiskDir } from '@src/domain.operations/actor/enrolled/getActorOndiskDir';
import { getAllActorsOndisk } from '@src/domain.operations/actor/enrolled/getAllActorsOndisk';
import { getBrainOndiskDir } from '@src/domain.operations/actor/enrolled/getBrainOndiskDir';
import { getHookDispatchManifestPathOfBrainDir } from '@src/domain.operations/brains/dispatch/getHookDispatchManifestPathOfBrainDir';
import { getOneHookDispatchManifest } from '@src/domain.operations/brains/dispatch/getOneHookDispatchManifest';

/**
 * .what = each enrolled actor whose own manifest has a rule in it
 * .why = where no linked role has a hook any more, these alone have one left to lose; the rest have
 *   naught to change
 *
 * .note = a manifest that can't be read counts as one with rules, since its actor's sync repairs it
 */
export const getAllActorsWithHookRules = async (input: {
  repoPath: string;
}): Promise<ActorOndisk[]> => {
  // .note = deliberate mutation: one actor at a time, in order; the list is local
  const actors: ActorOndisk[] = [];
  for (const actor of getAllActorsOndisk({ repoPath: input.repoPath })) {
    const brainDir = getBrainOndiskDir({
      actorDir: getActorOndiskDir({
        repoPath: input.repoPath,
        exid: actor.exid,
      }),
    });
    const path = getHookDispatchManifestPathOfBrainDir({ brainDir });
    if (await isManifestWithRules({ path })) actors.push(actor);
  }
  return actors;
};

/**
 * .what = whether the manifest at a path has a rule, or can't be read
 */
const isManifestWithRules = async (input: {
  path: string;
}): Promise<boolean> => {
  try {
    const manifest = await getOneHookDispatchManifest(input);
    return !!manifest && manifest.rules.length > 0;
  } catch (error) {
    if (!(error instanceof HelpfulError)) throw error;
    return true;
  }
};
