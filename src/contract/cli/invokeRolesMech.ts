import type { Command } from 'commander';
import { ConstraintError, UnexpectedCodePathError } from 'helpful-errors';

import { getEpochSecondsOfNow } from '@src/domain.operations/mech/getEpochSecondsOfNow';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';

import { emitCliRefusal } from './emitCliRefusal';
import { invokeRolesMechQuarantineDelOfUnit } from './invokeRolesMechQuarantineDelOfUnit';
import { invokeRolesMechUnits } from './invokeRolesMechUnits';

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
 * .what = a whole number flag, at least `min`, or its default where absent
 * .why = a typo must refuse loud and name the flag, never read a window or a floor as zero
 */
const asCountOfFlag = (input: {
  raw: string | undefined;
  flag: string;
  min: number;
  fallback: number;
}): number => {
  if (input.raw === undefined) return input.fallback;
  if (!/^\d+$/.test(input.raw) || Number(input.raw) < input.min)
    ConstraintError.throw(
      `${input.flag} must be a whole number of ${input.min} or more`,
      {
        [input.flag.replace(/^--/, '')]: input.raw,
        hint: `pass a whole number, e.g. \`${input.flag} ${input.fallback}\``,
      },
    );
  return Number(input.raw);
};

/**
 * .what = the section of mech.yml `--kind` names: hook by default; a plural reads alike
 */
const asKindOfFlag = (input: {
  raw: string | undefined;
}): import('@src/domain.objects/MechLine').MechLineKind => {
  const kind = (input.raw ?? 'hook').replace(/s$/, '');
  if (
    kind === 'hook' ||
    kind === 'cron' ||
    kind === 'daemon' ||
    kind === 'skill'
  )
    return kind;
  return ConstraintError.throw(
    '--kind must be one of hook, cron, daemon, skill',
    {
      kind: input.raw,
      hint: 'pass a section of mech.yml, e.g. `--kind hook`, or drop it',
    },
  );
};

/**
 * .what = the `roles mech cost` arm: per role, what its lines of one kind come to, then per event
 * .why = answers "what does each role run, which of it spends past its line, and what does each
 *   tool call pay?" in the seat it runs in (case=5 [t0])
 *
 * .note = its operations load inside the action, so no other `roles` command pays for them
 */
const invokeRolesMechCost = async (input: {
  kind: import('@src/domain.objects/MechLine').MechLineKind;
  role: string | null;
  hours: number;
  minRuns: number;
  output: 'tree' | 'json';
}): Promise<void> => {
  const [
    { existsSync, readFileSync },
    { now, subDuration },
    { asMechRecordLines },
    { getAllMechFilesOfRepo },
    { getAllMechLedgerEntries },
    { getAllMechQuarantineMarkers },
    { getOneMechLedgerDirOfRepo },
    { getOneMechManifestPathOfRepo },
    { getOneMechQuarantineDirOfRepo },
    { asMechRecordPathOfManifest },
    { asHookDispatchRulesFromManifestText },
    { asMechCostRolesOfScene },
    { asMechCostEventsOfRules },
    { asMechCostReportLines },
  ] = await Promise.all([
    import('node:fs'),
    import('iso-time'),
    import('@src/domain.operations/mech/asMechRecordLines'),
    import('@src/domain.operations/mech/getAllMechFilesOfRepo'),
    import('@src/domain.operations/mech/getAllMechLedgerEntries'),
    import('@src/domain.operations/mech/getAllMechQuarantineMarkers'),
    import('@src/domain.operations/mech/getOneMechLedgerDirOfRepo'),
    import('@src/domain.operations/mech/getOneMechManifestPathOfRepo'),
    import('@src/domain.operations/mech/getOneMechQuarantineDirOfRepo'),
    import('@src/domain.operations/mech/asMechRecordPathOfManifest'),
    import(
      '@src/domain.operations/brains/dispatch/asHookDispatchRulesFromManifestText'
    ),
    import('@src/domain.operations/mech/asMechCostRolesOfScene'),
    import('@src/domain.operations/mech/asMechCostEventsOfRules'),
    import('@src/domain.operations/mech/asMechCostReportLines'),
  ]);
  const repoPath = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
  const configDir = process.env.CLAUDE_CONFIG_DIR ?? null;

  // the declared lines, of the one role asked for or of every role
  const mechFiles = getAllMechFilesOfRepo({ repoPath }).filter(
    (one) => input.role === null || one.roleSlug === input.role,
  );

  // what this seat's dispatcher reads: its manifest, its record, and its markers
  const manifestPath = getOneMechManifestPathOfRepo({ repoPath, configDir });
  const manifestText = getFileContentOrNull({ path: manifestPath });
  const rules = manifestText
    ? asHookDispatchRulesFromManifestText({
        text: manifestText,
        path: manifestPath,
      })
    : [];
  const recordLines = asMechRecordLines({
    recordText: getFileContentOrNull({
      path: asMechRecordPathOfManifest({ manifestPath }),
    }),
  });
  const keysQuarantined = new Set(
    getAllMechQuarantineMarkers({
      quarantineDir: getOneMechQuarantineDirOfRepo({
        repoPath,
        quarantineDirOverride: process.env.RHACHET_QUARANTINE_DIR ?? null,
      }),
    }).map((marker) => marker.key),
  );

  // what each line spent in the window
  const until = now();
  const { entries, files } = getAllMechLedgerEntries({
    ledgerDir: getOneMechLedgerDirOfRepo({
      repoPath,
      configDir,
      ledgerDirOverride: process.env.RHACHET_MECH_LEDGER_DIR ?? null,
    }),
    range: { since: subDuration(until, { hours: input.hours }), until },
  });

  // per role, then per event
  const roles = asMechCostRolesOfScene({
    mechFiles,
    recordLines,
    keysQuarantined,
    entries,
    kind: input.kind,
    minRuns: input.minRuns,
  });
  const events =
    input.kind === 'hook'
      ? asMechCostEventsOfRules({ rules, mechFiles, keysQuarantined })
      : [];

  // the json contract, or the readout
  if (input.output === 'json') {
    console.log(
      JSON.stringify(
        {
          kind: input.kind,
          hours: input.hours,
          dayFiles: files.length,
          roles,
          events,
        },
        null,
        2,
      ),
    );
    return;
  }
  asMechCostReportLines({
    kind: input.kind,
    hours: input.hours,
    roles,
    events,
    dayFiles: files.length,
  }).forEach((line) => console.log(line));
};

/**
 * .what = the `roles mech measure` arm: one priced hook against its stock twin, for parity and cost
 * .why = a fits regex or a deny text cuts what a hook costs only while it keeps the hook's verdict;
 *   this runs each payload of a corpus through the dispatcher twice, with the line's record and
 *   without it, and names each payload where the two disagree (vision `roles mech measure`)
 *
 * .note = the dispatcher is this package's own `bin/hooks.dispatch.sh`, three dirs above this
 *   file in src and in dist alike
 * .note = every run lands in a temp dir that is removed at the end; the seat's ledger, record,
 *   and markers are never written
 */
const invokeRolesMechMeasure = async (input: {
  hook: string;
  corpus: string | null;
  runs: number;
  output: 'tree' | 'json';
}): Promise<void> => {
  const [
    { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync },
    { tmpdir },
    path,
    { MalfunctionError },
    { getAllMechFilesOfRepo },
    { getOneMechManifestPathOfRepo },
    { asMechRecordPathOfManifest },
    { asMechRecordText },
    { asHookDispatchRulesFromManifestText },
    { asHookDispatchManifestText },
    { HOOK_DISPATCH },
    { asMechMeasureTargetOfName },
    { getAllMechMeasurePayloads },
    { genMechMeasureRun },
    { asMechMeasureReportLines },
  ] = await Promise.all([
    import('node:fs'),
    import('node:os'),
    import('node:path'),
    import('helpful-errors'),
    import('@src/domain.operations/mech/getAllMechFilesOfRepo'),
    import('@src/domain.operations/mech/getOneMechManifestPathOfRepo'),
    import('@src/domain.operations/mech/asMechRecordPathOfManifest'),
    import('@src/domain.operations/mech/asMechRecordText'),
    import(
      '@src/domain.operations/brains/dispatch/asHookDispatchRulesFromManifestText'
    ),
    import('@src/domain.operations/brains/dispatch/asHookDispatchManifestText'),
    import('@src/domain.operations/brains/dispatch/constants'),
    import('@src/domain.operations/mech/asMechMeasureTargetOfName'),
    import('@src/domain.operations/mech/getAllMechMeasurePayloads'),
    import('@src/domain.operations/mech/genMechMeasureRun'),
    import('@src/domain.operations/mech/asMechMeasureReportLines'),
  ]);
  const repoPath = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
  const configDir = process.env.CLAUDE_CONFIG_DIR ?? null;

  // the rules this seat's dispatcher runs, and the priced lines of every role
  const manifestPath = getOneMechManifestPathOfRepo({ repoPath, configDir });
  const mechFiles = getAllMechFilesOfRepo({ repoPath });
  const manifestText = getFileContentOrNull({ path: manifestPath });
  const rules = manifestText
    ? asHookDispatchRulesFromManifestText({
        text: manifestText,
        path: manifestPath,
      })
    : [];

  // the hook the name names; a line no manifest rule wires is refused, with the nearest
  const found = asMechMeasureTargetOfName({
    name: input.hook,
    rules,
    mechFiles,
  });
  if (!found.target)
    return ConstraintError.throw(
      `no wired hook is named \`${input.hook}\`: no manifest rule of this seat runs a mech.yml line by that name`,
      {
        nearest: found.nearest,
        hint: 'name a line from `rhx roles mech cost`, or its full key; `rhx init --hooks` wires a new line',
      },
    );
  const { target } = found;

  // the corpus: --corpus, else `.corpus/<line>` beside the line's mech.yml
  const corpusDir = input.corpus
    ? path.resolve(repoPath, input.corpus)
    : path.join(
        repoPath,
        path.dirname(target.mechFile.path),
        '.corpus',
        target.lineName,
      );
  const corpusPath = path.relative(repoPath, corpusDir) || '.';
  const payloads = getAllMechMeasurePayloads({ corpusDir });
  if (payloads.length === 0)
    return ConstraintError.throw(
      `no payload to measure \`${target.key}\` against`,
      {
        corpus: corpusPath,
        hint: `add one claude hook payload per file, as ${corpusPath}/<tool>/<name>.json (the stdin the hook reads), or pass --corpus <dir>`,
      },
    );

  // the dispatcher this package ships
  const dispatcherPath = path.join(
    __dirname,
    '..',
    '..',
    '..',
    'bin',
    'hooks.dispatch.sh',
  );
  if (!existsSync(dispatcherPath))
    throw new MalfunctionError(
      'the hook dispatcher is absent beside this package',
      { dispatcherPath },
    );

  // two manifests of the target's rules: the stock twin alone, and the prefiltered with its record
  const scratchDir = mkdtempSync(path.join(tmpdir(), 'rhachet-mech-measure-'));
  try {
    const stockManifest = path.join(
      scratchDir,
      'stock',
      HOOK_DISPATCH.manifest,
    );
    const fastManifest = path.join(scratchDir, 'fast', HOOK_DISPATCH.manifest);
    const manifestText = asHookDispatchManifestText({ rules: target.rules });
    mkdirSync(path.dirname(stockManifest), { recursive: true });
    mkdirSync(path.dirname(fastManifest), { recursive: true });
    writeFileSync(stockManifest, manifestText);
    writeFileSync(fastManifest, manifestText);
    writeFileSync(
      asMechRecordPathOfManifest({ manifestPath: fastManifest }),
      asMechRecordText({ rules: target.rules, mechFiles }) ?? '',
    );
    const scratch = {
      repoPath,
      dispatcherPath,
      quarantineDir: path.join(scratchDir, 'quarantine'),
      tracePath: path.join(scratchDir, 'trace'),
    };

    // each payload, each run, the two sides back to back so they share the box's load
    const cases = payloads.map((payload) => {
      const event = payload.event ?? target.rules[0]!.event;
      const sides = Array.from({ length: input.runs }, () => ({
        stock: genMechMeasureRun({
          ...scratch,
          manifestPath: stockManifest,
          event,
          payload: payload.text,
        }),
        fast: genMechMeasureRun({
          ...scratch,
          manifestPath: fastManifest,
          event,
          payload: payload.text,
        }),
      }));
      return {
        payload,
        stock: sides.map((one) => one.stock),
        fast: sides.map((one) => one.fast),
      };
    });

    // the json contract, or the readout; a disagreement exits 2
    const report = asMechMeasureReportLines({
      invocation: `roles mech measure --hook ${input.hook} --runs ${input.runs}`,
      key: target.key,
      corpusPath,
      runs: input.runs,
      cases,
    });
    if (input.output === 'json')
      console.log(
        JSON.stringify(
          {
            key: target.key,
            corpus: corpusPath,
            runs: input.runs,
            isParity: report.stderr === null,
            cases: cases.map((one) => ({
              name: one.payload.name,
              stock: one.stock,
              fast: one.fast,
            })),
          },
          null,
          2,
        ),
      );
    if (input.output === 'tree')
      report.stdout.forEach((line) => console.log(line));
    if (report.stderr) emitCliRefusal({ lines: report.stderr });
  } finally {
    rmSync(scratchDir, { recursive: true, force: true });
  }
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
  const repoPath = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
  const configDir = process.env.CLAUDE_CONFIG_DIR ?? null;

  // the priced lines this seat's dispatcher reads
  const recordPath = getOneMechRecordPathOfRepo({ repoPath, configDir });
  const recordText = getFileContentOrNull({ path: recordPath });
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
    recordText: getFileContentOrNull({ path: recordPath }),
  });
  const quarantineDir = getOneMechQuarantineDirOfRepo({
    repoPath,
    quarantineDirOverride: process.env.RHACHET_QUARANTINE_DIR ?? null,
  });
  const markers = getAllMechQuarantineMarkers({ quarantineDir });

  // the key the name names; an unknown name is refused, never read as free
  if (input.mech === null)
    return { lines, markers, quarantineDir, repoPath, key: null };
  const named = asMechKeyOfName({ name: input.mech, lines, markers });
  if (named.kind === 'found')
    return { lines, markers, quarantineDir, repoPath, key: named.key };
  if (named.kind === 'ambiguous') {
    emitCliRefusal({
      lines: [
        `✋ ConstraintError: \`${input.mech}\` names ${named.keys.length} mechs, one per role that shares the line name`,
        ...named.keys.map((one) => `   ├─ ${one}`),
        '   └─ fix: name the full key of the one you mean',
      ],
    });
    return null;
  }
  const nearest = asMechNearestKeys({
    name: input.mech,
    candidates: [
      ...new Set([
        ...lines.map((line) => line.key),
        ...markers.map((marker) => marker.key),
      ]),
    ],
  });
  emitCliRefusal({
    lines: [
      `✋ ConstraintError: no mech is named \`${input.mech}\`: no mech.yml line and no marker holds it, so its quarantine state is unknown, not free`,
      `   ├─ nearest: ${nearest.length ? nearest.join(', ') : '(no priced line, no marker)'}`,
      '   └─ fix: name a line from `rhx roles mech quarantine get`, or its full key',
    ],
  });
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
  const refuse = (lines: string[]): void => emitCliRefusal({ lines });

  // a line with no marker: naught to lift; a del converges, so a re-run says so and exits 0
  const marker = scene.markers.find((it) => it.key === key);
  if (!marker) {
    console.log(
      [header, '   └─ naught to lift', `      └─ ${key} has no marker`].join(
        '\n',
      ),
    );
    return;
  }

  // a unit's marker: lifted plainly, with its unit unmasked
  if (marker.kind === 'cron' || marker.kind === 'daemon')
    return invokeRolesMechQuarantineDelOfUnit({
      marker,
      header,
      mode: input.mode,
      trial: input.trial,
      quarantineDir: scene.quarantineDir,
      refuse,
    });

  // the preconditions of the lift, before the plan or the apply
  const [
    { asMechQuarantineLiftRefusal },
    { setMechQuarantineLifted },
    { asMechQuarantineLiftRefusalLines },
  ] = await Promise.all([
    import('@src/domain.operations/mech/asMechQuarantineLiftRefusal'),
    import('@src/domain.operations/mech/setMechQuarantineLifted'),
    import('./asMechQuarantineLiftRefusalLines'),
  ]);
  const line = scene.lines.find((it) => it.key === key) ?? null;
  const bounds = { cpu: line?.cpu ?? null, wall: line?.wall ?? null };
  const refusalLinesOf = (
    refusal: Parameters<typeof asMechQuarantineLiftRefusalLines>[0]['refusal'],
  ): string[] =>
    asMechQuarantineLiftRefusalLines({
      refusal,
      key,
      kind: marker.kind,
      unit: null,
      trialRuns: input.trial,
      bounds,
    });
  const refusal = asMechQuarantineLiftRefusal({
    marker,
    line,
    how:
      input.trial === null
        ? { kind: 'plain' }
        : { kind: 'trial', runs: input.trial },
  });
  if (refusal) return refuse(refusalLinesOf(refusal));

  // a plain lift: plan, then apply
  if (input.trial === null) {
    if (input.mode === 'plan') {
      [
        header,
        '   └─ plan',
        `      ├─ lift ${key} (clear its strikes and its marker)`,
        '      └─ --mode apply removes the marker',
      ].forEach((it) => console.log(it));
      return;
    }
    setMechQuarantineLifted(
      {
        quarantineDir: scene.quarantineDir,
        marker,
        line,
        how: { kind: 'plain' },
        nowS: getEpochSecondsOfNow(),
      },
      { systemctl: null },
    );
    [header, '   └─ lifted', `      └─ ${key} (strikes cleared)`].forEach(
      (it) => console.log(it),
    );
    return;
  }

  // a lift by trial: the plan
  if (!line) return refuse(refusalLinesOf({ reason: 'no-line' }));
  if (input.mode === 'plan') {
    [
      header,
      '   └─ plan',
      `      ├─ run ${key} ${input.trial} times, net of 5 empty runs, against cpu ${line.cpu ?? '—'} · wall ${line.wall ?? '—'}`,
      '      └─ --mode apply runs the trial, and lifts the marker only if every run is under every bound',
    ].forEach((it) => console.log(it));
    return;
  }

  // the trial: the marker goes only where every run is under every bound
  const lifted = setMechQuarantineLifted(
    {
      quarantineDir: scene.quarantineDir,
      marker,
      line,
      how: {
        kind: 'trial',
        runs: input.trial,
        payloadPath: input.payload ?? '/dev/null',
        repoPath: scene.repoPath,
      },
      nowS: getEpochSecondsOfNow(),
    },
    { systemctl: null },
  );
  if (lifted.kind === 'refused') return refuse(refusalLinesOf(lifted.refusal));
  const outcome = lifted.trial;
  if (!outcome)
    throw new UnexpectedCodePathError('a lift by trial returned no trial', {
      key,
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
      'read what each priced mech costs and spent, measure a hook against its stock twin, and lift a hook from quarantine',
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

  mechCommand
    .command('cost')
    .description(
      'per role, what each line of one mech.yml kind comes to, then per event',
    )
    .option('--kind <section>', 'hook, cron, daemon, or skill (default: hook)')
    .option('--role <slug>', 'one role alone (default: every priced role)')
    .option('--hours <count>', 'the ledger window, in hours (default: 72)')
    .option(
      '--min-runs <count>',
      'the runs a line needs before it is judged over (default: 20)',
    )
    .option('--output <form>', 'tree or json (default: tree)')
    .action(
      async (opts: {
        kind?: string;
        role?: string;
        hours?: string;
        minRuns?: string;
        output?: string;
      }) => {
        await invokeRolesMechCost({
          kind: asKindOfFlag({ raw: opts.kind }),
          role: opts.role ?? null,
          hours: asCountOfFlag({
            raw: opts.hours,
            flag: '--hours',
            min: 1,
            fallback: 72,
          }),
          minRuns: asCountOfFlag({
            raw: opts.minRuns,
            flag: '--min-runs',
            min: 1,
            fallback: 20,
          }),
          output: asOutputOfFlag({ raw: opts.output }),
        });
      },
    );

  mechCommand
    .command('measure')
    .description(
      'one priced hook against its stock twin: parity of verdicts, and cost, over a payload corpus',
    )
    .requiredOption(
      '--hook <name>',
      'a mech.yml line name, or its full key (repo.role.line)',
    )
    .option(
      '--corpus <dir>',
      'a dir of hook payloads, <tool>/*.json or *.json (default: .corpus/<line> beside its mech.yml)',
    )
    .option(
      '--runs <count>',
      'the runs of each payload, each side (default: 5)',
    )
    .option('--output <form>', 'tree or json (default: tree)')
    .action(
      async (opts: {
        hook: string;
        corpus?: string;
        runs?: string;
        output?: string;
      }) => {
        await invokeRolesMechMeasure({
          hook: opts.hook,
          corpus: opts.corpus ?? null,
          runs: asCountOfFlag({
            raw: opts.runs,
            flag: '--runs',
            min: 1,
            fallback: 5,
          }),
          output: asOutputOfFlag({ raw: opts.output }),
        });
      },
    );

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

  invokeRolesMechUnits({ command: mechCommand });
};
