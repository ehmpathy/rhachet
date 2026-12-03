import type { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';
import { delFileSync } from '@src/infra/filesystem/delFileSync';

import { getOneBrainAuthHolderPath } from './getOneBrainAuthHolderPath';

/**
 * .what = remove the holder at one scope; a no-op when that scope holds none
 * .why = a stale clone holder is swept (case=13); idempotent, so a retry is safe
 */
export const delBrainAuthHolder = (input: {
  home: string;
  brain: string;
  scope: BrainAuthScope;
}): void => {
  delFileSync({ path: getOneBrainAuthHolderPath(input) });
};
