import type { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';

/**
 * .what = the day count of `--days`, a positive whole number
 * .why = a typo must refuse loud, never grade an empty window as `no data`
 */
const asDaysOfFlag = (input: { raw: string | undefined }): number => {
  if (input.raw === undefined) return 1;
  if (!/^[1-9]\d*$/.test(input.raw))
    ConstraintError.throw('--days must be a positive whole number', {
      days: input.raw,
      hint: 'pass a count of days, e.g. `--days 3`',
    });
  return Number(input.raw);
};

/**
 * .what = the output form of `--output`, tree or json
 */
const asOutputOfFlag = (input: {
  raw: string | undefined;
}): 'tree' | 'json' => {
  if (input.raw === undefined || input.raw === 'tree') return 'tree';
  if (input.raw === 'json') return 'json';
  return ConstraintError.throw('--output must be one of tree, json', {
    output: input.raw,
    hint: 'pass `--output json` for the contract a caller reads, or drop it',
  });
};

/**
 * .what = the `roles mech ledger` arm: grade each priced hook of this seat on its run ledger
 * .why = answers "which hook spends past its line?" on what the hooks spent (case=5 [t1])
 *
 * .note = its operations load inside the action, so no other `roles` command pays for them
 */
const invokeRolesMechLedger = async (input: {
  days: number;
  output: 'tree' | 'json';
}): Promise<void> => {
  const [
    { existsSync, readFileSync },
    { now, subDuration },
    { asMechRecordLines },
    { getAllMechLedgerEntries },
    { getAllMechLedgerGrades },
    { asMechLedgerReportLines },
    { getOneMechLedgerDirOfRepo },
    { getOneMechRecordPathOfRepo },
  ] = await Promise.all([
    import('node:fs'),
    import('iso-time'),
    import('@src/domain.operations/mech/asMechRecordLines'),
    import('@src/domain.operations/mech/getAllMechLedgerEntries'),
    import('@src/domain.operations/mech/getAllMechLedgerGrades'),
    import('@src/domain.operations/mech/asMechLedgerReportLines'),
    import('@src/domain.operations/mech/getOneMechLedgerDirOfRepo'),
    import('@src/domain.operations/mech/getOneMechRecordPathOfRepo'),
  ]);
  const repoPath = process.cwd();
  const configDir = process.env.CLAUDE_CONFIG_DIR ?? null;

  // the priced lines this seat's dispatcher reads
  const recordPath = getOneMechRecordPathOfRepo({ repoPath, configDir });
  const recordText = existsSync(recordPath)
    ? readFileSync(recordPath, 'utf-8')
    : null;
  const lines = asMechRecordLines({ recordText });

  // what each line spent in the window
  const until = now();
  const range = { since: subDuration(until, { days: input.days }), until };
  const ledgerDir = getOneMechLedgerDirOfRepo({
    repoPath,
    configDir,
    ledgerDirOverride: process.env.RHACHET_MECH_LEDGER_DIR ?? null,
  });
  const { entries, files, linesUnread } = getAllMechLedgerEntries({
    ledgerDir,
    range,
  });
  const grades = getAllMechLedgerGrades({ lines, entries });

  // the json contract, or the readout
  if (input.output === 'json') {
    console.log(
      JSON.stringify({ range, ledgerDir, files, linesUnread, grades }, null, 2),
    );
    return;
  }
  asMechLedgerReportLines({
    grades,
    days: input.days,
    files: files.length,
    linesUnread,
  }).forEach((line) => console.log(line));
};

/**
 * .what = the mode of `--mode`, plan or apply; plan by default
 */
const asModeOfFlag = (input: { raw: string | undefined }): 'plan' | 'apply' => {
  if (input.raw === undefined || input.raw === 'plan') return 'plan';
  if (input.raw === 'apply') return 'apply';
  return ConstraintError.throw('--mode must be one of plan, apply', {
    mode: input.raw,
    hint: 'pass `--mode apply` to lift the marker, or drop it to see the plan',
  });
};

/**
 * .what = the run count of `--trial`, a positive whole number, or null where absent
 */
const asTrialOfFlag = (input: { raw: string | undefined }): number | null => {
  if (input.raw === undefined) return null;
  if (!/^[1-9]\d*$/.test(input.raw))
    ConstraintError.throw('--trial must be a positive whole number of runs', {
      trial: input.raw,
      hint: 'pass a count of runs, e.g. `--trial 3`',
    });
  return Number(input.raw);
};

/**
 * .what = the seat's priced lines, its quarantine root, its markers, and the key a name names
 * .why = `get` and `del` read the same three things, and refuse an unknown name the same way
 *
 * .note = an unknown name prints the pinned refusal on stderr and returns null; the caller sets
 *   exit 2 and prints naught on stdout
 */
const getOneMechQuarantineScene = async (input: {
  mech: string | null;
}): Promise<{
  lines: import('@src/domain.operations/mech/asMechRecordLines').MechRecordLine[];
  markers: import('@src/domain.objects/MechQuarantineMarker').MechQuarantineMarker[];
  quarantineDir: string;
  repoPath: string;
  key: string | null;
} | null> => {
  const [
    { existsSync, readFileSync },
    { asMechRecordLines },
    { getOneMechRecordPathOfRepo },
    { getOneMechQuarantineDirOfRepo },
    { getAllMechQuarantineMarkers },
    { asMechKeyOfName },
    { asMechNearestKeys },
  ] = await Promise.all([
    import('node:fs'),
    import('@src/domain.operations/mech/asMechRecordLines'),
    import('@src/domain.operations/mech/getOneMechRecordPathOfRepo'),
    import('@src/domain.operations/mech/getOneMechQuarantineDirOfRepo'),
    import('@src/domain.operations/mech/getAllMechQuarantineMarkers'),
    import('@src/domain.operations/mech/asMechKeyOfName'),
    import('@src/domain.operations/mech/asMechNearestKeys'),
  ]);
  const repoPath = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
  const configDir = process.env.CLAUDE_CONFIG_DIR ?? null;

  // the priced lines, the root, and its markers
  const recordPath = getOneMechRecordPathOfRepo({ repoPath, configDir });
  const lines = asMechRecordLines({
    recordText: existsSync(recordPath)
      ? readFileSync(recordPath, 'utf-8')
      : null,
  });
  const quarantineDir = getOneMechQuarantineDirOfRepo({
    repoPath,
    quarantineDirOverride: process.env.RHACHET_QUARANTINE_DIR ?? null,
  });
  const markers = getAllMechQuarantineMarkers({ quarantineDir });

  // the key the name names; an unknown name is refused, never read as free
  if (input.mech === null)
    return { lines, markers, quarantineDir, repoPath, key: null };
  const key = asMechKeyOfName({ name: input.mech, lines, markers });
  if (key !== null) return { lines, markers, quarantineDir, repoPath, key };
  const nearest = asMechNearestKeys({
    name: input.mech,
    candidates: [
      ...new Set([
        ...lines.map((line) => line.key),
        ...markers.map((marker) => marker.key),
      ]),
    ],
  });
  console.error(
    [
      `✋ ConstraintError: no mech is named \`${input.mech}\`: no mech.yml line and no marker holds it, so its quarantine state is unknown, not free`,
      `   ├─ nearest: ${nearest.length ? nearest.join(', ') : '(no priced line, no marker)'}`,
      '   └─ fix: name a line from `rhx roles mech quarantine get`, or its full key',
    ].join('\n'),
  );
  return null;
};

/**
 * .what = the `roles mech quarantine get` arm: name each benched line, and every priced line
 * .why = answers "which hook is benched, why, and how do i lift it?" (case=7 [t0])
 */
const invokeRolesMechQuarantineGet = async (input: {
  mech: string | null;
  output: 'tree' | 'json';
}): Promise<void> => {
  const scene = await getOneMechQuarantineScene({ mech: input.mech });
  if (!scene) {
    process.exitCode = 2;
    return;
  }
  const { asMechQuarantineReportLines } = await import(
    '@src/domain.operations/mech/asMechQuarantineReportLines'
  );
  const mech =
    input.mech !== null && scene.key !== null
      ? { typed: input.mech, key: scene.key }
      : null;

  // the json contract, or the readout
  if (input.output === 'json') {
    console.log(
      JSON.stringify(
        {
          quarantineDir: scene.quarantineDir,
          markers: scene.markers.filter(
            (marker) => mech === null || marker.key === mech.key,
          ),
        },
        null,
        2,
      ),
    );
    return;
  }
  asMechQuarantineReportLines({
    markers: scene.markers,
    lines: scene.lines,
    mech,
  }).forEach((line) => console.log(line));
};

/**
 * .what = the `roles mech quarantine del` arm: lift one benched line, plainly or by trial
 * .why = the only way a marker leaves (case=7 [t1] [t2] [t3]); plan by default
 *
 * .note = a refusal names the fix on stderr, sets exit 2, and leaves the marker in place
 */
const invokeRolesMechQuarantineDel = async (input: {
  mech: string;
  mode: 'plan' | 'apply';
  trial: number | null;
  payload: string | null;
}): Promise<void> => {
  const scene = await getOneMechQuarantineScene({ mech: input.mech });
  if (!scene || scene.key === null) {
    process.exitCode = 2;
    return;
  }
  const key = scene.key;
  const header = `🪝 roles mech quarantine del --mech ${input.mech}${input.trial === null ? '' : ` --trial ${input.trial}`} --mode ${input.mode}`;
  const refuse = (lines: string[]): void => {
    console.error(lines.join('\n'));
    process.exitCode = 2;
  };

  // a line with no marker: naught to lift
  const marker = scene.markers.find((it) => it.key === key);
  if (!marker)
    return refuse([
      `✋ ConstraintError: ${key} has no marker, so naught is lifted`,
      '   └─ fix: read which lines are benched with `rhx roles mech quarantine get`',
    ]);

  // a plain lift: plan, then apply
  const { delMechQuarantineMarker } = await import(
    '@src/domain.operations/mech/delMechQuarantineMarker'
  );
  if (input.trial === null) {
    if (input.mode === 'plan') {
      [
        header,
        '   └─ plan',
        `      ├─ lift ${key} (clear its strikes and its marker)`,
        '      └─ --mode apply removes the marker',
      ].forEach((line) => console.log(line));
      return;
    }
    delMechQuarantineMarker({
      quarantineDir: scene.quarantineDir,
      key,
      nowS: Math.floor(Date.now() / 1000),
      releasedBy: { kind: 'plain' },
    });
    [header, '   └─ lifted', `      └─ ${key} (strikes cleared)`].forEach(
      (line) => console.log(line),
    );
    return;
  }

  // a lift by trial: refused where a trial cannot prove the cure
  if (marker.trialRefused)
    return refuse([
      `✋ ConstraintError: ${key} re-tripped in one window of a release by trial, so a trial cannot lift it again`,
      `   └─ fix: cure the cost, then lift it plainly with \`rhx roles mech quarantine del --mech ${key} --mode apply\``,
    ]);
  const line = scene.lines.find((it) => it.key === key);
  if (!line)
    return refuse([
      `✋ ConstraintError: ${key} has no line in the compiled record, so no trial can read its bounds`,
      `   └─ fix: run \`rhx init --hooks\`, or lift it plainly with \`rhx roles mech quarantine del --mech ${key} --mode apply\``,
    ]);
  if (marker.breachRuns !== null && input.trial < marker.breachRuns)
    return refuse([
      `✋ ConstraintError: --trial ${input.trial} is under the breach of ${marker.breachRuns} runs`,
      `   └─ fix: pass \`--trial ${marker.breachRuns}\` or more`,
    ]);
  if (input.mode === 'plan') {
    [
      header,
      '   └─ plan',
      `      ├─ run ${key} ${input.trial} times, net of 5 empty runs, against cpu ${line.cpu ?? '—'} · wall ${line.wall ?? '—'}`,
      '      └─ --mode apply runs the trial, and lifts the marker only if every run is under every bound',
    ].forEach((it) => console.log(it));
    return;
  }

  // the trial
  const { getOneMechTrialOutcome } = await import(
    '@src/domain.operations/mech/getOneMechTrialOutcome'
  );
  const outcome = getOneMechTrialOutcome({
    command: line.command,
    bounds: { cpu: line.cpu, wall: line.wall },
    runs: input.trial,
    payloadPath: input.payload ?? '/dev/null',
    repoPath: scene.repoPath,
  });
  const runOver = outcome.runs.findIndex((run) => run.over !== null);
  if (runOver >= 0) {
    const run = outcome.runs[runOver];
    const spent =
      run?.over === 'timeout'
        ? 'ran past its timeout'
        : run?.over === 'wall'
          ? `spent wall ${run.wall} ms against a line of ${line.wall}`
          : `spent cpu ${run?.cpu} ms against a line of ${line.cpu}`;
    return refuse([
      `✋ ConstraintError: trial refused: run ${runOver + 1} ${spent}`,
      `   ├─ mech = ${key}`,
      '   ├─ the marker stays',
      '   └─ fix: cure the cost, then retry the trial',
    ]);
  }
  delMechQuarantineMarker({
    quarantineDir: scene.quarantineDir,
    key,
    nowS: Math.floor(Date.now() / 1000),
    releasedBy: {
      kind: 'trial',
      windowS: marker.breachWindowS ?? 3600,
    },
  });
  [
    header,
    `   ├─ baseline = ${outcome.baseline.runs} empty runs · cpu ${outcome.baseline.cpu} ms · wall ${outcome.baseline.wall} ms`,
    ...outcome.runs.map(
      (run, index) =>
        `   ├─ run ${index + 1} = cpu ${run.cpu} · wall ${run.wall} (net of baseline)`,
    ),
    '   └─ lifted',
    `      └─ ${key} (released by trial, ${input.trial} runs under every bound)`,
  ].forEach((it) => console.log(it));
};

/**
 * .what = adds the "roles mech" subcommand to the CLI
 * .why = reads what each priced hook (mech.yml) spent, from the run ledger the dispatcher keeps
 */
export const invokeRolesMech = ({ command }: { command: Command }): void => {
  const mechCommand = command
    .command('mech')
    .description(
      'read what each priced hook spent, and lift a hook from quarantine',
    );

  mechCommand
    .command('ledger')
    .description(
      'grade each priced hook of this seat against its mech.yml line',
    )
    .option('--days <count>', 'the window, in days back from now (default: 1)')
    .option('--output <form>', 'tree or json (default: tree)')
    .action(async (opts: { days?: string; output?: string }) => {
      const days = asDaysOfFlag({ raw: opts.days });
      const output = asOutputOfFlag({ raw: opts.output });
      await invokeRolesMechLedger({ days, output });
    });

  const quarantineCommand = mechCommand
    .command('quarantine')
    .description('read and lift the quarantine of a priced hook');

  quarantineCommand
    .command('get')
    .description('name each benched hook, and every priced line')
    .option('--mech <name>', 'one line, by its name or its full key')
    .option('--output <form>', 'tree or json (default: tree)')
    .action(async (opts: { mech?: string; output?: string }) => {
      const output = asOutputOfFlag({ raw: opts.output });
      await invokeRolesMechQuarantineGet({ mech: opts.mech ?? null, output });
    });

  quarantineCommand
    .command('del')
    .description('lift the quarantine of one hook (plan by default)')
    .requiredOption('--mech <name>', 'the line, by its name or its full key')
    .option('--mode <mode>', 'plan or apply (default: plan)')
    .option(
      '--trial <runs>',
      'lift only if this many runs each fall under every bound',
    )
    .option('--payload <file>', 'the stdin of each trial run (default: none)')
    .action(
      async (opts: {
        mech: string;
        mode?: string;
        trial?: string;
        payload?: string;
      }) => {
        const mode = asModeOfFlag({ raw: opts.mode });
        const trial = asTrialOfFlag({ raw: opts.trial });
        await invokeRolesMechQuarantineDel({
          mech: opts.mech,
          mode,
          trial,
          payload: opts.payload ?? null,
        });
      },
    );
};
