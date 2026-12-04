import type { BrainHookDispatchEvent } from '@src/domain.objects/BrainHookDispatchEvent';
import type { BrainHookDispatchRule } from '@src/domain.objects/BrainHookDispatchRule';

import { asBrainHookDispatchManifestText } from './asBrainHookDispatchManifestText';
import { asBrainHookOfBrainHookDispatchRule } from './asBrainHookOfBrainHookDispatchRule';
import { getOneBrainHookDispatchManifest } from './getOneBrainHookDispatchManifest';
import { getOneBrainHookDispatchRuleOfBrainHook } from './getOneBrainHookDispatchRuleOfBrainHook';
import { setBrainHookDispatchManifest } from './setBrainHookDispatchManifest';

/**
 * .what = derive each manifest rule's file fields (kind, path, frame, args) again from its
 *   declared command, and rewrite the manifest only where one changed
 * .why = the sync diffs declared hooks, and a declared hook is unchanged when only its file moved
 *   or its shebang changed; its row would keep a stale kind or path, and a bash rule turned node
 *   would be sourced as bash. a fresh derive after every sync keeps each row true to its file
 *
 * .note = an absent manifest returns `rules: null`, apart from an empty one (`[]`), and naught is
 *   written: the dispatcher step wires no event where no manifest is
 * .note = a manifest whose bytes already match is not rewritten, so a re-sync writes naught
 */
export const setBrainHookDispatchManifestRederived = async (input: {
  manifestPath: string;
  repoPath: string;
  events: BrainHookDispatchEvent[];
}): Promise<{ rules: BrainHookDispatchRule[] | null }> => {
  // read the rules as last written
  const manifest = await getOneBrainHookDispatchManifest({
    path: input.manifestPath,
  });
  if (!manifest) return { rules: null };

  // derive each one again, from the hook it was declared as
  const rules = manifest.rules.flatMap((rule) => [
    getOneBrainHookDispatchRuleOfBrainHook({
      hook: asBrainHookOfBrainHookDispatchRule({ rule, events: input.events }),
      repoPath: input.repoPath,
      events: input.events,
    }),
  ]);

  // rewrite where a row changed, or where the file is of an older text shape (no label lines, an
  //   older head): the bytes on disk are compared, so a manifest always converges to what a sync writes
  const isChanged =
    asBrainHookDispatchManifestText({ rules }) !== manifest.text;
  if (isChanged)
    await setBrainHookDispatchManifest({ path: input.manifestPath, rules });
  return { rules };
};
