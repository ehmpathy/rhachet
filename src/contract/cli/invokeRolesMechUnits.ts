import type { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';

/**
 * .what = the mode of `--mode`, plan or apply
 */
const asModeOfFlag = (input: { raw: string | undefined }): 'plan' | 'apply' => {
  if (input.raw === undefined || input.raw === 'plan') return 'plan';
  if (input.raw === 'apply') return 'apply';
  return ConstraintError.throw('--mode must be one of plan, apply', {
    mode: input.raw,
    hint: 'pass `--mode apply` to write the units, or drop it to see the plan',
  });
};

/**
 * .what = the child branches of one section of a tree, under a trunk that goes on or ends
 */
const asBranchesOfItems = (input: {
  items: string[];
  empty: string;
  isLastSection: boolean;
}): string[] => {
  const trunk = input.isLastSection ? '      ' : '   │  ';
  const items = input.items.length ? input.items : [input.empty];
  return items.map(
    (item, index) =>
      `${trunk}${index === items.length - 1 ? '└─' : '├─'} ${item}`,
  );
};

/**
 * .what = the scene every unit verb reads: the repo, its unit lines, its roots, and systemctl
 * .why = four verbs read the same five things; each is resolved once, here
 *
 * .note = null where this host has no user systemd: the pinned refusal is on stderr, and the
 *   caller sets exit 2 (F6). hook and skill quarantine never reach this
 * .note = `RHACHET_MECH_SYSTEMCTL` names a stand-in systemctl (a test's); default `systemctl`
 * .note = a unit runs with no CLAUDE_CONFIG_DIR, so its ledger is the repo actor's, the one a
 *   bare `rhx roles mech cost` reads
 */
const getOneMechUnitScene = async (): Promise<{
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
  if (!isMechSystemdReachable({}, { systemctl })) {
    console.error(
      [
        '✋ ConstraintError: unit quarantine needs systemd user units, and this host has none',
        `   ├─ checked = ${binary} --user show-environment (not found)`,
        '   └─ fix: run unit verbs on a linux host with a user systemd; hook and skill quarantine work here as-is',
      ].join('\n'),
    );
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

/**
 * .what = the `roles mech units install` arm: write a drop-in per priced unit, and one poll
 * .why = a unit is measured only once its stop calls the strike; plan by default, so a human sees
 *   each file before it is written
 *
 * .note = the unit dir is `RHACHET_MECH_UNIT_DIR`, else `$XDG_CONFIG_HOME/systemd/user`, else
 *   `~/.config/systemd/user`
 * .note = the strike and the poll call this package's own `bin/run.jit` by the node that runs
 *   now, by absolute path, since a user unit has none of the human's PATH
 */
const invokeRolesMechUnitsInstall = async (input: {
  mode: 'plan' | 'apply';
  isPollEnabled: boolean;
}): Promise<void> => {
  const scene = await getOneMechUnitScene();
  if (!scene) {
    process.exitCode = 2;
    return;
  }
  const [{ homedir }, path, { asMechUnitDropinFiles }, { setMechUnitDropins }] =
    await Promise.all([
      import('node:os'),
      import('node:path'),
      import('@src/domain.operations/mech/asMechUnitDropinFiles'),
      import('@src/domain.operations/mech/setMechUnitDropins'),
    ]);
  const unitDir =
    process.env.RHACHET_MECH_UNIT_DIR ??
    path.join(
      process.env.XDG_CONFIG_HOME ?? path.join(homedir(), '.config'),
      'systemd',
      'user',
    );
  const invocation = `${process.execPath} ${path.join(__dirname, '..', '..', '..', 'bin', 'run.jit')}`;
  const { files, pollTimer } = asMechUnitDropinFiles({
    repoPath: scene.repoPath,
    unitDir,
    lines: scene.lines,
    invocation,
  });
  const header = `🪝 roles mech units install --mode ${input.mode}${input.isPollEnabled ? ' --enable' : ''}`;
  const lineBranches = asBranchesOfItems({
    items: scene.lines.map(
      (line) => `${line.key} (${line.kind}, ${line.unit})`,
    ),
    empty: '(no priced cron or daemon line)',
    isLastSection: false,
  });

  // the plan: each file, and what apply does
  if (input.mode === 'plan') {
    [
      header,
      '   ├─ lines',
      ...lineBranches,
      '   │',
      '   └─ plan',
      ...asBranchesOfItems({
        items: [
          ...files.map((file) => `write ${file.path}`),
          `--mode apply writes them and reloads the user manager${input.isPollEnabled ? `, then enables ${pollTimer}` : '; --enable starts the poll'}`,
        ],
        empty: '',
        isLastSection: true,
      }),
    ].forEach((line) => console.log(line));
    return;
  }

  // the apply: write what differs, reload, and start the poll where asked
  const outcome = setMechUnitDropins(
    { files, pollTimer, isPollEnabled: input.isPollEnabled },
    { systemctl: scene.systemctl },
  );
  [
    header,
    '   ├─ lines',
    ...lineBranches,
    '   │',
    '   └─ installed',
    ...asBranchesOfItems({
      items: [
        ...outcome.written.map((file) => `wrote ${file}`),
        ...outcome.kept.map((file) => `kept ${file}`),
        input.isPollEnabled
          ? `enabled ${pollTimer}`
          : `poll not enabled (pass --enable to start ${pollTimer})`,
      ],
      empty: '',
      isLastSection: true,
    }),
  ].forEach((line) => console.log(line));
};

/**
 * .what = the `roles mech units strike` arm: measure the run of a unit that just stopped
 * .why = the `ExecStopPost` of each priced unit calls this with `%n`; one ledger entry per run
 *
 * .note = an unpriced unit is a no-op with exit 0, so a stray drop-in never fails a unit's stop
 */
const invokeRolesMechUnitsStrike = async (input: {
  unit: string;
}): Promise<void> => {
  const scene = await getOneMechUnitScene();
  if (!scene) {
    process.exitCode = 2;
    return;
  }
  const { genMechUnitStrike } = await import(
    '@src/domain.operations/mech/genMechUnitStrike'
  );
  const outcome = genMechUnitStrike(
    {
      unit: input.unit,
      lines: scene.lines,
      ledgerDir: scene.ledgerDir,
      quarantineDir: scene.quarantineDir,
      nowS: Math.floor(Date.now() / 1000),
    },
    { systemctl: scene.systemctl },
  );
  [
    `🪝 roles mech units strike --unit ${input.unit}`,
    `   └─ ${outcome.outcome}${outcome.key === null ? '' : ` = ${outcome.key}`}`,
  ].forEach((line) => console.log(line));
};

/**
 * .what = the `roles mech units poll` arm: read the cpu rate of each live daemon
 * .why = a daemon never stops, so its strike never fires; the poll timer calls this instead
 *
 * .note = `RHACHET_MECH_POLL_INTERVAL_S` names the interval the timer runs at (default 300), the
 *   unit of a daemon's `cost.pute.cpu` where it declares no per-minute bound
 */
const invokeRolesMechUnitsPoll = async (): Promise<void> => {
  const scene = await getOneMechUnitScene();
  if (!scene) {
    process.exitCode = 2;
    return;
  }
  const { genMechUnitPoll } = await import(
    '@src/domain.operations/mech/genMechUnitPoll'
  );
  const intervalRaw = process.env.RHACHET_MECH_POLL_INTERVAL_S ?? '300';
  if (!/^[1-9]\d*$/.test(intervalRaw))
    ConstraintError.throw(
      'RHACHET_MECH_POLL_INTERVAL_S must be a positive whole number',
      {
        RHACHET_MECH_POLL_INTERVAL_S: intervalRaw,
        hint: 'unset it for the 300s the poll timer runs at',
      },
    );
  const outcomes = genMechUnitPoll(
    {
      lines: scene.lines,
      ledgerDir: scene.ledgerDir,
      quarantineDir: scene.quarantineDir,
      pollIntervalS: Number(intervalRaw),
      nowS: Math.floor(Date.now() / 1000),
    },
    { systemctl: scene.systemctl },
  );
  [
    '🪝 roles mech units poll',
    ...asBranchesOfItems({
      items: outcomes.map((one) => `${one.key} = ${one.outcome}`),
      empty: '(no priced daemon line)',
      isLastSection: true,
    }).map((line) => line.replace(/^ {3}/, '')),
  ].forEach((line) => console.log(line));
};

/**
 * .what = the `roles mech units census` arm: every user unit, priced or not, and every orphan mask
 * .why = answers "what runs on this box that no line prices?"; names only, never stops a unit
 *
 * .note = the unpriced processes of the seat's own cgroup are named only where no `--unit` narrows
 *   the read; `RHACHET_MECH_PROC_DIR` names a stand-in for `/proc`
 */
const invokeRolesMechUnitsCensus = async (input: {
  unit: string | null;
}): Promise<void> => {
  const scene = await getOneMechUnitScene();
  if (!scene) {
    process.exitCode = 2;
    return;
  }
  const [{ getAllMechUnitCensus }, { getAllMechUnpricedProcesses }] =
    await Promise.all([
      import('@src/domain.operations/mech/getAllMechUnitCensus'),
      import('@src/domain.operations/mech/getAllMechUnpricedProcesses'),
    ]);
  const census = getAllMechUnitCensus(
    {
      lines: scene.lines,
      quarantineDir: scene.quarantineDir,
      unit: input.unit,
    },
    { systemctl: scene.systemctl },
  );
  const procs =
    input.unit === null
      ? getAllMechUnpricedProcesses({
          procDir: process.env.RHACHET_MECH_PROC_DIR ?? '/proc',
          selfPid: process.pid,
        })
      : [];
  [
    `🪝 roles mech units census${input.unit === null ? '' : ` --unit ${input.unit}`}`,
    '   ├─ units',
    ...asBranchesOfItems({
      items: census.units.map(
        (one) => `${one.unit} = ${one.key ?? 'unpriced'}`,
      ),
      empty: '(no user service or timer)',
      isLastSection: false,
    }),
    '   │',
    '   ├─ orphan masks',
    ...asBranchesOfItems({
      items: census.orphanMasks.map(
        (one) =>
          `${one.unit} (of ${one.key}, no marker; fix = systemctl --user unmask ${one.unit})`,
      ),
      empty: '(none)',
      isLastSection: false,
    }),
    '   │',
    '   └─ unpriced processes',
    ...asBranchesOfItems({
      items: procs.map((one) => `${one.comm} pid ${one.pid}, ${one.cpuS}s cpu`),
      empty: input.unit === null ? '(none)' : '(not read under --unit)',
      isLastSection: true,
    }),
  ].forEach((line) => console.log(line));
};

/**
 * .what = the unit arm of `roles mech quarantine del`: unmask a benched unit, then lift its marker
 * .why = one verb lifts every marker (case=7); a unit's lift is half done until its manager may
 *   start it again, so the unmask comes first and the marker goes only once it took
 *
 * .note = a trial runs a hook against a payload; a unit has none, so `--trial` is refused
 * .note = a marker whose line no mech.yml declares names no unit: only the marker is lifted
 * .note = an unmask that did not take is refused with exit 2, and the marker stays
 */
export const invokeRolesMechQuarantineDelOfUnit = async (input: {
  key: string;
  kind: 'cron' | 'daemon';
  header: string;
  mode: 'plan' | 'apply';
  trial: number | null;
  quarantineDir: string;
  refuse: (lines: string[]) => void;
}): Promise<void> => {
  if (input.trial !== null)
    return input.refuse([
      `✋ ConstraintError: ${input.key} is a ${input.kind}, and a trial runs only a hook`,
      `   └─ fix: cure the cost, then lift it plainly with \`rhx roles mech quarantine del --mech ${input.key} --mode apply\``,
    ]);
  const scene = await getOneMechUnitScene();
  if (!scene) {
    process.exitCode = 2;
    return;
  }
  const [
    { asMechUnitTimerOfLine },
    { setMechUnitReleased },
    { delMechQuarantineMarker },
  ] = await Promise.all([
    import('@src/domain.operations/mech/asMechUnitTimerOfLine'),
    import('@src/domain.operations/mech/setMechUnitReleased'),
    import('@src/domain.operations/mech/delMechQuarantineMarker'),
  ]);
  const line = scene.lines.find((one) => one.key === input.key) ?? null;
  const steps = line
    ? [
        `unmask ${line.unit} and ${asMechUnitTimerOfLine({ line })}`,
        line.kind === 'cron'
          ? `start ${asMechUnitTimerOfLine({ line })}`
          : `restart ${line.unit}`,
        `lift ${input.key} (clear its strikes and its marker)`,
      ]
    : [
        `lift ${input.key} (no mech.yml line names its unit, so naught is unmasked)`,
      ];

  // the plan
  if (input.mode === 'plan') {
    [
      input.header,
      '   └─ plan',
      ...asBranchesOfItems({
        items: [...steps, '--mode apply runs these, in order'],
        empty: '',
        isLastSection: true,
      }),
    ].forEach((one) => console.log(one));
    return;
  }

  // the unmask first; the marker stays where it did not take
  const released = line
    ? setMechUnitReleased({ line }, { systemctl: scene.systemctl })
    : null;
  if (released?.isMasked)
    return input.refuse([
      `✋ ConstraintError: ${line?.unit} is still masked after the unmask, so its marker stays`,
      `   ├─ is-enabled = ${released.enabled}`,
      `   └─ fix: read \`systemctl --user status ${line?.unit}\`, unmask it by hand, then retry`,
    ]);
  delMechQuarantineMarker({
    quarantineDir: input.quarantineDir,
    key: input.key,
    nowS: Math.floor(Date.now() / 1000),
    releasedBy: { kind: 'plain' },
  });
  [
    input.header,
    '   └─ lifted',
    ...asBranchesOfItems({
      items: [
        `${input.key} (strikes cleared)`,
        ...(released ? [`is-enabled = ${released.enabled}`] : []),
      ],
      empty: '',
      isLastSection: true,
    }),
  ].forEach((one) => console.log(one));
};

/**
 * .what = adds the `roles mech units` subcommand: the quarantine of priced crons and daemons
 * .why = a cron or a daemon has no stop hook to judge it at; systemd's own stop and a poll timer
 *   are its moments, and a bench is a mask (F6)
 *
 * .note = every verb refuses with exit 2 on a host with no user systemd
 */
export const invokeRolesMechUnits = ({
  command,
}: {
  command: Command;
}): void => {
  const unitsCommand = command
    .command('units')
    .description(
      'measure and bench the priced crons and daemons that run as user systemd units',
    );

  unitsCommand
    .command('install')
    .description(
      'write a strike drop-in per priced unit, and one poll timer (plan by default)',
    )
    .option('--mode <mode>', 'plan or apply (default: plan)')
    .option('--enable', 'enable and start the poll timer')
    .action(async (opts: { mode?: string; enable?: boolean }) => {
      await invokeRolesMechUnitsInstall({
        mode: asModeOfFlag({ raw: opts.mode }),
        isPollEnabled: opts.enable === true,
      });
    });

  unitsCommand
    .command('strike')
    .description(
      'measure the run of a unit that just stopped (its ExecStopPost calls this)',
    )
    .requiredOption('--unit <name>', 'the unit that stopped (systemd %n)')
    .action(async (opts: { unit: string }) => {
      await invokeRolesMechUnitsStrike({ unit: opts.unit });
    });

  unitsCommand
    .command('poll')
    .description(
      'read the cpu rate of each live priced daemon (its poll timer calls this)',
    )
    .action(async () => {
      await invokeRolesMechUnitsPoll();
    });

  unitsCommand
    .command('census')
    .description(
      'name every user unit by the line that prices it, every orphan mask, and unpriced processes',
    )
    .option('--unit <name>', 'one unit alone')
    .action(async (opts: { unit?: string }) => {
      await invokeRolesMechUnitsCensus({ unit: opts.unit ?? null });
    });
};
