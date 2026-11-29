import type { MechQuarantineMarker } from '@src/domain.objects/MechQuarantineMarker';

import { getAllMechQuarantineMarkers } from './getAllMechQuarantineMarkers';
import { getOneMechQuarantineDirOfRepo } from './getOneMechQuarantineDirOfRepo';

/**
 * .what = the host facts the init `🧮 hook lines` report reads: the quarantine markers of the repo
 * .why = init names each benched line, and each safety line kept live over its line (vision
 *   `## the outputs`, init --hooks)
 *
 * .note = `env` carries RHACHET_QUARANTINE_DIR, as the dispatcher reads it
 */
export const getOneMechInitReportScene = (input: {
  repoPath: string;
  env: Record<string, string | undefined>;
}): { markers: MechQuarantineMarker[] } => {
  const quarantineDir = getOneMechQuarantineDirOfRepo({
    repoPath: input.repoPath,
    quarantineDirOverride: input.env.RHACHET_QUARANTINE_DIR ?? null,
  });
  return { markers: getAllMechQuarantineMarkers({ quarantineDir }) };
};
