import { join } from 'node:path';
import { BRAIN_HOOK_DISPATCH } from './constants';

/**
 * .what = the path of a brain dir's dispatch manifest (`<brainDir>/hooks.dispatch.manifest`)
 * .why = the sync, the enroll derive and the actor tally each locate the manifest; one getter
 *   keeps them on one path, so a move of the manifest is one change
 */
export const getBrainHookDispatchManifestPathOfBrainDir = (input: {
  brainDir: string;
}): string => join(input.brainDir, BRAIN_HOOK_DISPATCH.manifest);
