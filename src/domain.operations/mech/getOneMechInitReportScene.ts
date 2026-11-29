import type { MechQuarantineMarker } from '@src/domain.objects/MechQuarantineMarker';

import type { MechFileOfRole } from './getAllMechFilesOfRepo';
import { getAllMechQuarantineMarkers } from './getAllMechQuarantineMarkers';
import { getOneMechQuarantineDirOfRepo } from './getOneMechQuarantineDirOfRepo';
import { getOneMechSystemctl } from './getOneMechSystemctl';
import { isMechSystemdReachable } from './isMechSystemdReachable';

/**
 * .what = the two host facts the init `🧮 hook lines` report reads: the markers of the repo, and
 *   whether this host can run a timed or resident line
 * .why = init names each benched line, each safety line kept live over its line, and each cron or
 *   daemon line this host cannot run (vision `## the outputs`, init --hooks)
 *
 * .note = systemd is asked only where some line is a cron or a daemon, so an init that prices no
 *   such line spawns no systemctl
 * .note = `env` carries RHACHET_QUARANTINE_DIR and RHACHET_MECH_SYSTEMCTL, as the dispatcher and
 *   the unit verbs read them
 */
export const getOneMechInitReportScene = (input: {
  repoPath: string;
  mechFiles: MechFileOfRole[];
  env: Record<string, string | undefined>;
}): { markers: MechQuarantineMarker[]; isSystemdReachable: boolean } => {
  // the markers of the repo
  const quarantineDir = getOneMechQuarantineDirOfRepo({
    repoPath: input.repoPath,
    quarantineDirOverride: input.env.RHACHET_QUARANTINE_DIR ?? null,
  });
  const markers = getAllMechQuarantineMarkers({ quarantineDir });

  // the host's user systemd, asked only where a line needs it
  const hasUnitLine = input.mechFiles.some((one) =>
    one.file.lines.some(
      (line) => line.kind === 'cron' || line.kind === 'daemon',
    ),
  );
  if (!hasUnitLine) return { markers, isSystemdReachable: true };
  const systemctl = getOneMechSystemctl({
    binary: input.env.RHACHET_MECH_SYSTEMCTL ?? 'systemctl',
  });
  return { markers, isSystemdReachable: isMechSystemdReachable({ systemctl }) };
};
