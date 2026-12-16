import type { BrainHookDispatchRule } from '@src/domain.objects/BrainHookDispatchRule';
import { setFileAtomic } from '@src/infra/setFileAtomic';

import { asBrainHookDispatchManifestText } from './asBrainHookDispatchManifestText';

/**
 * .what = write the manifest at a path, whole, via temp + rename
 * .why = a dispatcher that starts mid-write reads the prior manifest or the next one, never half
 */
export const setBrainHookDispatchManifest = async (input: {
  path: string;
  rules: BrainHookDispatchRule[];
}): Promise<void> =>
  setFileAtomic({
    path: input.path,
    content: asBrainHookDispatchManifestText({ rules: input.rules }),
  });
