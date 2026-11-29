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
 * .what = adds the "roles mech" subcommand to the CLI
 * .why = reads what each priced hook (mech.yml) spent, from the run ledger the dispatcher keeps
 */
export const invokeRolesMech = ({ command }: { command: Command }): void => {
  const mechCommand = command
    .command('mech')
    .description('read what each priced hook spent, from the run ledger');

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
};
