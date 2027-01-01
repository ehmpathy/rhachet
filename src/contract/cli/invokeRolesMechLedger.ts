import type { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';
import { now as getNow } from 'iso-time';

import { daoMechLedger } from '@src/access/daos/daoMechLedger';
import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechInvocationRecord } from '@src/domain.objects/mech/MechInvocationRecord';
import type { MechLedgerRecord } from '@src/domain.objects/mech/MechLedgerRecord';
import type { MechQuarantineReach } from '@src/domain.objects/mech/MechQuarantineOrder';
import { asMechInvokerText } from '@src/domain.operations/mech/quarantine/asMechInvokerText';
import { asMechLedgerLine } from '@src/domain.operations/mech/report/asMechLedgerLine';
import { asMechRecordCauses } from '@src/domain.operations/mech/report/asMechRecordCauses';
import { asMechReportHeadNodes } from '@src/domain.operations/mech/report/asMechReportHeadNodes';
import { asMechReportNoneNodes } from '@src/domain.operations/mech/report/asMechReportNoneNodes';
import {
  getOneMechInvocationSeen,
  type MechWords,
} from '@src/domain.operations/mech/report/getOneMechInvocationSeen';
import { getOneMechReportSpan } from '@src/domain.operations/mech/report/getOneMechReportSpan';
import { asCountText } from '@src/utils/asCountText';
import { asTreeNodeLines, type TreeNode } from '@src/utils/asTreeNodeLines';

import { asCliOutputMode } from './asCliOutputMode';
import { asIsoDurationOfFlag } from './asIsoDurationOfFlag';
import { asMechPickOfFlags } from './asMechPickOfFlags';
import type { ContextMechVerb } from './genContextMechVerb';
import { withMechVerb } from './withMechVerb';

interface LedgerFlags {
  skill?: string;
  trigg?: string;
  clone?: string;
  cause?: string;
  since?: string;
  follow?: true;
  invocation?: string;
  scope?: string;
  output?: string;
}

/**
 * .what = adds `roles mech ledger`: each invocation, as it is on record, and one of them with its words
 * .why = a figure in a report is of many. here is each one, to find the odd one out, and to watch a change land
 *
 * .note = it prints as it reads, so a ledger of any size takes no room here; json is one record per line
 * .note = what rhachet did for itself is in `statistics`, never here: no one invoked it
 */
export const invokeRolesMechLedger = (input: {
  mechCommand: Command;
}): void => {
  const command = input.mechCommand;
  command
    .command('ledger')
    .description('each invocation on record, the newest last')
    .option('--skill <skill>', 'its bare name, or its whole address')
    .option(
      '--trigg <trigg>',
      'call, hook://brain.<event>, cron://<period>, or sock://<stream>',
    )
    .option('--clone <@:clone>', 'one clone, by its slug or its serial')
    .option(
      '--cause <word>',
      'how it went, as refused, quarantined, struck, time.cpu, or lost',
    )
    .option('--since <span>', 'how far back, as PT1H or P7D (default: "PT1H")')
    .option('--follow', 'print each new one as it lands, till you stop it')
    .option(
      '--invocation <invocation>',
      'one alone, by its name, and what it wrote',
    )
    .option(
      '--scope <tree|grove>',
      'this worktree, or every one on the box (default: "tree")',
    )
    .option(
      '--output <tree|json>',
      'for a person, or for a machine, a record per line',
      'tree',
    )
    .addHelpText(
      'after',
      '\nexample\n  $ rhx roles mech ledger --skill git.commit.set --since PT1H\n  $ rhx roles mech ledger --follow\n',
    )
    .action(async (flags: LedgerFlags) => {
      const { invocation } = flags;
      if (invocation === undefined)
        return withMechVerb({ command, flags }, async (context) =>
          tellAll({ flags }, context),
        );

      // a name is one on the whole box, so it is found from anywhere
      return withMechVerb(
        { command, flags: { ...flags, scope: flags.scope ?? 'grove' } },
        async () => asOne({ invocation, flags }),
      );
    });
};

/** one invocation: its record, and then its words */
const asOne = async (input: {
  invocation: string;
  flags: LedgerFlags;
}): ReturnType<Parameters<typeof withMechVerb>[1]> => {
  const { invocation, flags } = input;
  const { skill, trigg, clone, cause, since, follow } = flags;
  const beside = Object.entries({ skill, trigg, clone, cause, since, follow })
    .filter(([, value]) => value !== undefined)
    .flatMap(([name]) => [`--${name}`]);
  if (beside.length > 0)
    throw new ConstraintError('--invocation names one alone already', {
      beside,
      hint: `leave ${beside.join(' and ')} out`,
    });
  const seen = await getOneMechInvocationSeen({ invocation });
  if (!seen)
    throw new ConstraintError('no invocation on record has that name', {
      invocation,
      hint: "its record may be past the ledger's limit. see which there are: rhx roles mech ledger --since P7D --scope grove",
    });
  const { record, words } = seen;
  const wrote: TreeNode =
    words.kind === 'lines'
      ? { text: 'what it wrote', below: [{ quote: words.lines }] }
      : {
          text: 'what it wrote = none to show',
          below: [asWhyNoWordsText(words)],
        };
  return {
    head: `⚡ roles mech ledger --invocation ${invocation}`,
    nodes: [
      asMechLedgerLine({ record }),
      `tree = ${record.tree}`,
      `invoked by = ${asWhoInvokedText({ record })}`,
      ...('invoke' in record.invoked
        ? [`its call = ${record.invoked.invoke}`]
        : []),
      ...(record.report && record.report.cleanup.left.length > 0
        ? [`it left = ${record.report.cleanup.left.join(', ')}`]
        : []),
      wrote,
    ],
    data: { record, words },
  };
};

/** no person is there as a timer or an event wakes a skill, so with no clone a record names its trigg */
const asWhoInvokedText = (input: {
  record: Pick<MechInvocationRecord, 'invoked' | 'invoker'>;
}): string => {
  const { invoked, invoker } = input.record;
  return invoker.clone === null && invoked.trigg !== 'call'
    ? invoked.trigg
    : asMechInvokerText({ by: invoker });
};

const asWhyNoWordsText = (
  words: Extract<MechWords, { kind: 'none' }>,
): string => {
  if (words.why === 'never-began') return 'it never began, so it wrote naught';
  if (words.why === 'not-kept')
    return "its words went to whoever ran it, and no copy is kept of a call's or a hook's";
  if (words.why === 'journal-refused') return words.cause;
  return 'the journal has none by its name. it may have written naught; or the journal dropped them, as it does with its oldest, and with all past some 35,000 lines in 30 s';
};

/**
 * .what = each record of the span that the flags pick, printed as it is read; then each new one, on `--follow`
 */
const tellAll = async (
  input: { flags: LedgerFlags },
  context: ContextMechVerb,
): Promise<null> => {
  const { flags } = input;
  const { scope, now } = context;
  const mode = asCliOutputMode({ raw: flags.output });
  const pick = asMechPickOfFlags(flags, context.cli);
  const since = asIsoDurationOfFlag({
    flag: '--since',
    raw: flags.since,
    sample: 'PT1H',
  });
  const span = getOneMechReportSpan({ span: since ?? 'PT1H', now });

  // print each as it is read, and none twice
  const told = { count: 0, slugs: new Set<string>() };
  const tell = (record: MechLedgerRecord): void => {
    if (!isPicked({ record, pick, cause: flags.cause ?? null })) return;
    if (flags.follow && 'slug' in record) {
      if (told.slugs.has(record.slug)) return;
      told.slugs.add(record.slug);
    }
    told.count++;
    console.log(
      mode === 'json'
        ? JSON.stringify(record)
        : `   ├─ ${asMechLedgerLine({ record })}`,
    );
  };

  // one that only follows has no span to tell of
  const [scopeNode = '', ...spanNodes] = asMechReportHeadNodes({ scope, span });
  const looksBack = !flags.follow || since !== null;
  if (mode === 'tree') {
    console.log(`⚡ roles mech ledger${flags.follow ? ' --follow' : ''}`);
    for (const node of [scopeNode, ...(looksBack ? spanNodes : [])])
      console.log(`   ├─ ${String(node)}`);
  }

  // the place to follow from is taken before the past is read, so none falls between the two
  const fresh: MechLedgerRecord[] = [];
  const past = { read: Promise.resolve() };
  const reader = process.ppid;
  const followed = flags.follow
    ? daoMechLedger.follow(
        {
          scope,
          every: MECH_BUILTIN_LIMITS.ledger.followEvery,
          getReader: () => (process.ppid === reader ? 'here' : 'gone'),
          now: getNow,
        },
        (record) => {
          fresh.push(record);
          void past.read.then(() => fresh.splice(0).forEach(tell));
        },
      )
    : null;
  if (looksBack)
    past.read = daoMechLedger.get.all(
      { since: span.since, until: span.until, scope },
      tell,
    );
  await past.read;
  await followed;
  if (mode === 'tree')
    for (const line of asTreeNodeLines({
      nodes:
        told.count === 0
          ? asMechReportNoneNodes({ scope })
          : [asCountText({ count: told.count, of: 'record' })],
      indent: '   ',
    }))
      console.log(line);
  return null;
};

const isPicked = (input: {
  record: MechLedgerRecord;
  pick: Omit<MechQuarantineReach, 'tree'>;
  cause: string | null;
}): boolean => {
  const { record, pick, cause } = input;
  if (record.kind === 'upkeep') return false;
  const { skill, trigg, clone } = asWhoseOfRecord({ record });
  return (
    (pick.skill === null || pick.skill === skill) &&
    (pick.trigg === null || pick.trigg === trigg) &&
    (pick.clone === null || pick.clone === clone) &&
    (cause === null || asMechRecordCauses({ record }).includes(cause))
  );
};

const asWhoseOfRecord = (input: {
  record: Exclude<MechLedgerRecord, { kind: 'upkeep' }>;
}): Omit<MechQuarantineReach, 'tree'> => {
  const { record } = input;
  if (record.kind === 'invocation')
    return { ...record.invoked, clone: record.invoker.clone };
  if (record.kind === 'quarantine') return record.order;
  if (record.kind === 'event-refused')
    return {
      skill: record.invoked?.skill ?? null,
      trigg: record.trigg,
      clone: null,
    };
  return { ...record.invoked, clone: null };
};
