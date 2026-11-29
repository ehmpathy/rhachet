import { HOOK_DISPATCH } from '@src/domain.operations/brains/dispatch/constants';

import { join } from 'node:path';
import { asMechRecordPathOfManifest } from './asMechRecordPathOfManifest';

const BRAIN_DIR_SUFFIX = '/brain/.claude';

/**
 * .what = the compiled record this clone's dispatcher reads
 * .why = the `roles mech` verbs grade the lines of the seat they run in: the clone's own actor
 *   where CLAUDE_CONFIG_DIR names one, else the repo actor that `<repo>/.claude` reaches
 */
export const getOneMechRecordPathOfRepo = (input: {
  repoPath: string;
  configDir: string | null;
}): string => {
  const configDir = input.configDir?.replace(/\/+$/, '') ?? '';
  const brainDir = configDir.endsWith(BRAIN_DIR_SUFFIX)
    ? configDir
    : join(input.repoPath, '.claude');
  return asMechRecordPathOfManifest({
    manifestPath: join(brainDir, HOOK_DISPATCH.manifest),
  });
};
