import { emitCliRefusal } from './emitCliRefusal';

/**
 * .what = the scene every unit verb reads: the repo, its unit lines, its roots, and systemctl
 * .why = four verbs read the same five things; each is resolved once, here
 *
 * .note = null where this host has no user systemd: the pinned refusal is on stderr, with its
 *   `[args]` echo and exit 2 (F6). hook quarantine never reaches this
 * .note = `RHACHET_MECH_SYSTEMCTL` names a stand-in systemctl (a test's); default `systemctl`
 * .note = a unit runs with no CLAUDE_CONFIG_DIR, so its ledger is the repo actor's, the one a
 *   bare `rhx roles mech cost` reads
 */
export const getOneMechUnitScene = async (): Promise<{
  repoPath: string;
  lines: import('@src/domain.operations/mech/asMechUnitLinesOfFiles').MechUnitLine[];
  ledgerDir: string;
  quarantineDir: string;
  systemctl: import('@src/domain.operations/mech/getOneMechSystemctl').MechSystemctl;
} | null> => {
  const [
    { getAllMechFilesOfRepo },
    { asMechUnitLinesOfFiles },
    { getOneMechLedgerDirOfRepo },
    { getOneMechQuarantineDirOfRepo },
    { getOneMechSystemctl },
    { isMechSystemdReachable },
  ] = await Promise.all([
    import('@src/domain.operations/mech/getAllMechFilesOfRepo'),
    import('@src/domain.operations/mech/asMechUnitLinesOfFiles'),
    import('@src/domain.operations/mech/getOneMechLedgerDirOfRepo'),
    import('@src/domain.operations/mech/getOneMechQuarantineDirOfRepo'),
    import('@src/domain.operations/mech/getOneMechSystemctl'),
    import('@src/domain.operations/mech/isMechSystemdReachable'),
  ]);
  const binary = process.env.RHACHET_MECH_SYSTEMCTL ?? 'systemctl';
  const systemctl = getOneMechSystemctl({ binary });

  // no user systemd: refuse loud, never no-op
  if (!isMechSystemdReachable({ systemctl })) {
    emitCliRefusal({
      lines: [
        '✋ ConstraintError: unit quarantine needs systemd user units, and this host has none',
        `   ├─ checked = ${binary} --user show-environment (not found)`,
        '   └─ fix: run unit verbs on a linux host with a user systemd; hook quarantine works here as-is',
      ],
    });
    return null;
  }

  // the repo, its unit lines, and its two roots
  const repoPath = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
  return {
    repoPath,
    lines: asMechUnitLinesOfFiles({
      files: getAllMechFilesOfRepo({ repoPath }),
    }),
    ledgerDir: getOneMechLedgerDirOfRepo({
      repoPath,
      configDir: process.env.CLAUDE_CONFIG_DIR ?? null,
      ledgerDirOverride: process.env.RHACHET_MECH_LEDGER_DIR ?? null,
    }),
    quarantineDir: getOneMechQuarantineDirOfRepo({
      repoPath,
      quarantineDirOverride: process.env.RHACHET_QUARANTINE_DIR ?? null,
    }),
    systemctl,
  };
};
