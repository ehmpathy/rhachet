import { HOOK_DISPATCH_MANIFEST_NAME } from '@src/domain.objects/HookDispatchEvent';

import { join } from 'node:path';

const BRAIN_DIR_SUFFIX = '/brain/.claude';

/**
 * .what = the hook dispatch manifest this clone's dispatcher reads
 * .why = the `roles mech` verbs read the seat they run in: the clone's own actor where
 *   CLAUDE_CONFIG_DIR names one, else the repo actor that `<repo>/.claude` reaches
 */
export const getOneMechManifestPathOfRepo = (input: {
  repoPath: string;
  configDir: string | null;
}): string => {
  const configDir = input.configDir?.replace(/\/+$/, '') ?? '';
  const brainDir = configDir.endsWith(BRAIN_DIR_SUFFIX)
    ? configDir
    : join(input.repoPath, '.claude');
  return join(brainDir, HOOK_DISPATCH_MANIFEST_NAME);
};
