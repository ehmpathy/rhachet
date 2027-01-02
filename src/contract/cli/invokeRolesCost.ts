import type { Command } from 'commander';
import { ConstraintError, MalfunctionError } from 'helpful-errors';

import type { BrainHookEvent } from '@src/domain.objects/BrainHookEvent';
import { ContextCli } from '@src/domain.objects/ContextCli';
import { asBootCostReadout } from '@src/domain.operations/boot/asBootCostReadout';
import { asBootCostSweepOwnershipLines } from '@src/domain.operations/boot/asBootCostSweepOwnershipLines';
import { asBootCostSweepReachLines } from '@src/domain.operations/boot/asBootCostSweepReachLines';
import { asBootCostSweepRow } from '@src/domain.operations/boot/asBootCostSweepRow';
import { asBootCostSweepSubjectLines } from '@src/domain.operations/boot/asBootCostSweepSubjectLines';
import { asBootCostSweepSummary } from '@src/domain.operations/boot/asBootCostSweepSummary';
import { asBootSpecUnreadableLines } from '@src/domain.operations/boot/asBootSpecUnreadableLines';
import { asBootSubjectFlagSuffix } from '@src/domain.operations/boot/asBootSubjectFlagSuffix';
import { asBootSweepOverBudgetReadout } from '@src/domain.operations/boot/asBootSweepOverBudgetReadout';
import { asRoleBootFaultsHookReadout } from '@src/domain.operations/boot/asRoleBootFaultsHookReadout';
import { asRoleContentDefectHookReadout } from '@src/domain.operations/boot/asRoleContentDefectHookReadout';
import { asRoleContentDefectReceiptLines } from '@src/domain.operations/boot/asRoleContentDefectReceiptLines';
import { asRoleContentDefectRowTag } from '@src/domain.operations/boot/asRoleContentDefectRowTag';
import { asRoleDirRelOfSpec } from '@src/domain.operations/boot/asRoleDirRelOfSpec';
import type { BootSource } from '@src/domain.operations/boot/BootSource';
import { calcBootPayloadTokens } from '@src/domain.operations/boot/calcBootPayloadTokens';
import { genBootPayload } from '@src/domain.operations/boot/genBootPayload';
import { genOneRepoThisBootBudgetVerdict } from '@src/domain.operations/boot/genOneRepoThisBootBudgetVerdict';
import { getAllCostRows } from '@src/domain.operations/boot/getAllCostRows';
import { getAllLinkedRoleContentDefects } from '@src/domain.operations/boot/getAllLinkedRoleContentDefects';
import type { BootSpecCost } from '@src/domain.operations/boot/getAllRepoBootSpecCosts';
import { getAllRepoBootSpecCosts } from '@src/domain.operations/boot/getAllRepoBootSpecCosts';
import { getAllRepoThisBootFaults } from '@src/domain.operations/boot/getAllRepoThisBootFaults';
import { getAllRepoThisRoleContentDefects } from '@src/domain.operations/boot/getAllRepoThisRoleContentDefects';
import { getAllSpecsOverBudget } from '@src/domain.operations/boot/getAllSpecsOverBudget';
import { getOneBootSource } from '@src/domain.operations/boot/getOneBootSource';
import { isRoleContentDefectOfConsumer } from '@src/domain.operations/boot/isRoleContentDefectOfConsumer';
import { getOneBrainTokenCounter } from '@src/domain.operations/brainCost/getOneBrainTokenCounter';
import { HOOK_DISPATCH } from '@src/domain.operations/brains/dispatch/constants';
import { getOneStopSweepRelevance } from '@src/domain.operations/brains/getOneStopSweepRelevance';
import { isRepoStopSweepArmed } from '@src/domain.operations/brains/isRepoStopSweepArmed';
import { setCloneBootDriftNoticeForStop } from '@src/domain.operations/clone/setCloneBootDriftNoticeForStop';
import { asRoleModDriftHookReadout } from '@src/domain.operations/mods/asRoleModDriftHookReadout';
import { asRoleModFaultsHookReadout } from '@src/domain.operations/mods/asRoleModFaultsHookReadout';
import { genRoleModsUncostedReadout } from '@src/domain.operations/mods/genRoleModsUncostedReadout';
import { getAllRoleModDriftsOfRepo } from '@src/domain.operations/mods/getAllRoleModDriftsOfRepo';
import { getAllRoleModFaultsOfRepo } from '@src/domain.operations/mods/getAllRoleModFaultsOfRepo';
import { getOneRoleModMarkForRoleDir } from '@src/domain.operations/mods/getOneRoleModMarkForRoleDir';
import { getGitRepoRootOrNull } from '@src/infra/git/getGitRepoRootOrNull';
import { asTreesUnderOneRoot } from '@src/utils/asTreesUnderOneRoot';
import { CLONE_ENV_KEYS } from '@src/utils/cloneEnvKeys';
import { getOneTokensColumnWidth } from '@src/utils/getOneTokensColumnWidth';

import { dirname } from 'node:path';
import { asFlagList } from './asFlagList';
import { asHookNoticeReply } from './asHookNoticeReply';
import { asSubjectFlagValues } from './asSubjectFlagValues';
import {
  FLAGS_PER_PAYLOAD,
  getAllFlagsRefusedBesideAll,
} from './getAllFlagsRefusedBesideAll';
import { getAllSubjectSlugs } from './getAllSubjectSlugs';
import { getOneBootSourceRequest } from './getOneBootSourceRequest';
import { getOneRankLimit } from './getOneRankLimit';

/** whose boot was costed; a spec by its path is no role's, and has no skills to cost beside it */
type BootCostOf = { kind: 'all' } | { kind: 'role'; role: string };

/**
 * .what = the hook callers `--when` accepts — `hook.` plus each declared brain hook event
 * .why = a typo'd caller must refuse loud, never fall back to the hand-run voice
 *        (`rule.require.when-names-the-caller`)
 * .note = keyed by every `BrainHookEvent`, so a new event that goes undeclared here fails the
 *         type check rather than silently narrows the accepted callers
 */
const WHEN_HOOK_BY_EVENT: { [K in BrainHookEvent]: `hook.${K}` } = {
  onBoot: 'hook.onBoot',
  onTool: 'hook.onTool',
  onStop: 'hook.onStop',
  onTalk: 'hook.onTalk',
};
const WHEN_HOOK_VALUES: readonly string[] = Object.values(WHEN_HOOK_BY_EVENT);

/**
 * .what = whether a `--when` value names a declared hook caller
 * .why = names the membership check, so the guard reads as intent rather than a cast
 */
const isHookWhenValue = (input: { value: string }): boolean =>
  WHEN_HOOK_VALUES.includes(input.value);

/**
 * .what = the hook arm — this repo's own `.agent/repo=.this` boots checked against their cap,
 *         each mod's `of:` pin checked against the role installed, and the clone this stop runs
 *         in checked for boot drift
 * .why = all three drift with no upkeep, and a stop hook is the one moment every session passes
 *        through. a clone that never boots a modded role still stops, so the stop is where it
 *        learns its repo's mod now reads against a release it was not written for; a long-lived
 *        clone learns there that its boot moved on. one sweep names every drift at once
 *
 * 🔴 .note = it caps `.agent/repo=.this/role=*` ALONE. a linked role is its supplier's to
 *   cap (`rule.forbid.framework-owned-hooks`); a mod pin is this repo's own declaration
 * 🔴 .note = a boot drift never blocks a stop: a clone cannot reboot itself, so a block would
 *   only stall it. drift alone is a notice (a hook `systemMessage` on stdout, exit 0); beside a
 *   budget or mod block, its lines ride the same stderr. a drift fault is a malfunction (exit 1)
 *
 * .note = silent within budget, on a matched pin, on sound mods, and with no drift notice owed,
 *   so the hook prints only when a human or a clone must act
 * .note = a mod fault no longer refuses a boot — its role boots as published — so the stop is the
 *   surface that cannot be missed; it holds the first stop of each turn until each fault is cured,
 *   and reads each mod as it stands, so a cure clears the next stop with no re-render
 */
const invokeRolesCostForHook = async (input: {
  /**
   * whether claude already held this stop once, read at the cli edge from the var the hook
   *   dispatcher exports (`HOOK_DISPATCH.envStopHeld`)
   */
  isStopHeld: boolean;
}): Promise<void> => {
  const cwd = process.cwd();
  const invocation = 'roles cost --all --when hook.onStop';
  const context = new ContextCli({ cwd, gitroot: cwd });

  // the clone this stop runs in, checked for drift; it reads @this clone alone, and a fault is
  //   kept, so the budget still runs
  const driftChecked = getOneDriftNoticeOrFault({ cwd });

  // the five facts the sweep refuses a stop for, each checked only where the repo declares it
  //   (`rule.require.narrow-hooks-to-their-relevance`): an owned boot past its cap, an owned role
  //   that no boot has, an owned role whose content a birth set aside, a mod pin past its role, and
  //   a mod fault. an owned content defect (`rule.forbid.content-checks-that-halt-enroll`) and an owned
  //   role with no boot need no declaration: each is one that is not there, so a stop that runs at all
  //   checks both
  const relevance = getOneStopSweepRelevance({ gitroot: cwd });
  const {
    over,
    faults: faultsOfBoot,
    defects: defectsOfRepoThis,
  } = relevance.isBudgeted
    ? await genOneRepoThisBootBudgetVerdict({ cwd })
    : {
        over: [],
        faults: await getAllRepoThisBootFaults({ cwd }),
        defects: await getAllRepoThisRoleContentDefects({ cwd }),
      };

  // a defect in a file a mod supplies is the consumer's own, so it refuses as a `.this` one does; a
  //   supplier's defect is never named here, since the consumer cannot repair it
  //   (`rule.forbid.consumers-who-suffer-for-supplier-sins`)
  const defectsOfMods = relevance.isModded
    ? (await getAllLinkedRoleContentDefects({}, context)).filter((defect) =>
        isRoleContentDefectOfConsumer({ defect }),
      )
    : [];
  const defects = [...defectsOfRepoThis, ...defectsOfMods];
  const { drifts } = relevance.isModded
    ? getAllRoleModDriftsOfRepo({}, context)
    : { drifts: [] };
  const isOver = over.length > 0;
  const isDefected = defects.length > 0;
  const isDrifted = drifts.length > 0;

  // each readout is the human surface, and one stop names every fact at once under one echo of
  //   the invocation. the budget, defect, and drift readouts print even when the fault sweep
  //   throws, so a defect in the sweep never erases them
  const readoutsHeld = [
    ...(isOver
      ? [asBootSweepOverBudgetReadout({ invocation, over, cwd })]
      : []),
    ...(isDefected
      ? [asRoleContentDefectHookReadout({ invocation, defects })]
      : []),
    ...(faultsOfBoot.length > 0
      ? [asRoleBootFaultsHookReadout({ invocation, faults: faultsOfBoot })]
      : []),
    ...(isDrifted ? [asRoleModDriftHookReadout({ invocation, drifts })] : []),
  ];
  const faults = relevance.isModded
    ? await getAllRoleModFaultsOfRepo({}, context).catch((error: unknown) => {
        if (readoutsHeld.length > 0)
          console.error(
            asTreesUnderOneRoot({ trees: readoutsHeld }).join('\n'),
          );
        throw error;
      })
    : [];
  const isFaulted = faults.length > 0;

  // a fault alone holds the first stop of a turn and names its fix; a stop claude already held
  //   passes, so a fault the brain cannot cure pesters each turn and never loops the seat. an
  //   owned content defect refuses every stop, as a boot past its limit does: the clone can repair it
  const isHoldOwed =
    isOver ||
    isDefected ||
    isDrifted ||
    ((isFaulted || faultsOfBoot.length > 0) && !input.isStopHeld);

  // no hold owed: the clone's boot drift notice (or its fault) is the whole answer
  if (!isHoldOwed) {
    if (driftChecked.fault) throw driftChecked.fault;
    if (driftChecked.notice)
      console.log(asHookNoticeReply({ notices: [driftChecked.notice.lines] }));
    return;
  }

  // a hold owed: the drift notice or fault rides the same stderr, so one stop names every drift
  if (driftChecked.notice) console.error(driftChecked.notice.lines.join('\n'));
  if (driftChecked.fault) console.error(`${driftChecked.fault.message}\n`);
  const readouts = [
    ...readoutsHeld,
    ...(isFaulted ? [asRoleModFaultsHookReadout({ invocation, faults })] : []),
  ];
  console.error(asTreesUnderOneRoot({ trees: readouts }).join('\n'));

  // the tree is the whole hold: each fact, its fix, and the move that clears it. the hook sets
  //   its own exit 2, so no cli error tail restates the tree a second time below it
  process.exitCode = 2;
};

/**
 * .what = the boot drift notice this stop owes, or the fault that stopped its check
 * .why = a drift fault must never mask a budget or mod block, so it is returned, never thrown
 * .note = `--when hook.onStop` is its one caller
 */
const getOneDriftNoticeOrFault = (input: {
  cwd: string;
}): { notice: { lines: string[] } | null; fault: Error | null } => {
  try {
    const notice = setCloneBootDriftNoticeForStop({
      cwd: input.cwd,
      serial: process.env[CLONE_ENV_KEYS.serial] ?? null,
    });
    return { notice, fault: null };
  } catch (error) {
    // every drift fault is kept and thrown after the budget check; the op recasts a constraint
    //   to a malfunction (`asBootDriftHookFault`), so a drift fault alone never exits 2. each is a
    //   malfunction here too, so its message always opens on its own glyph and class
    if (error instanceof MalfunctionError)
      return { notice: null, fault: error };
    return {
      notice: null,
      fault: new MalfunctionError(
        'the boot drift check failed',
        error instanceof Error ? { cause: error } : { thrown: String(error) },
      ),
    };
  }
};

/**
 * .what = whether claude already held this stop once (`stop_hook_active`), as the hook
 *         dispatcher exports it
 * .why = a second hold of the same stop would loop the seat on a fault the brain cannot cure
 */
const isStopHeldOnce = (input: { env: NodeJS.ProcessEnv }): boolean =>
  input.env[HOOK_DISPATCH.envStopHeld] === '1';

/**
 * .what = the token count of each spec in a sweep roster, in roster order
 * .why = the tokens column width is a property of the roster, so it reads these counts
 */
const getAllTokensOfCosts = (input: { costs: BootSpecCost[] }): number[] =>
  input.costs.flatMap((one) => [
    one.tokens,
    ...one.subjects.map((subject) => subject.tokens),
  ]);

/**
 * .what = whether a role's mod mark is a plan its boot applied
 * .why = a stale or refused mod is skipped, so its role boots published; only a plan is a mod
 *        in the boot
 */
const isRoleModMarkApplied = (input: {
  mark: ReturnType<typeof getOneRoleModMarkForRoleDir>;
}): boolean => input.mark !== null && typeof input.mark === 'object';

/**
 * .what = the repo-wide arm — every boot spec this repo can reach, costed
 * .why = it answers the same question `roles cost` answers per spec, over the whole repo. a
 *        human who wants to know where their context budget goes asks it once, of every spec.
 *
 * 🔴 .note = it REPORTS, and never refuses — an over-budget spec is a marked row, and the arm
 *   exits 0 (requirement 9: a report a human typed answers, it does not gate). the refusal for
 *   this repo's own `.agent/repo=.this` boots is the hook arm's (`--when hook.onStop`).
 *
 * ⚠️ .note = a `(linked)` row is tagged, since its budget is another repo's to raise — the same
 *   ownership split the budget gate draws (requirement 8).
 */
const invokeRolesCostForAll = async (): Promise<void> => {
  const cwd = process.cwd();
  const context = new ContextCli({ cwd, gitroot: cwd });
  const { costs, unread, globs } = await getAllRepoBootSpecCosts({
    cwd,
    globs: null,
    subjects: true,
  });
  unread
    .flatMap((one) => asBootSpecUnreadableLines({ ...one, cwd }))
    .forEach((line) => console.error(line));

  // 🔴 the reach prints on BOTH arms, and the empty one is where it earns its lines: the sweep
  //    walks a glob POLICY rather than the whole repo, so *"none found"* is a claim
  //    about four paths that a reader would otherwise read as a claim about their repo
  const linesReach = asBootCostSweepReachLines({ globs });

  // a modded role the roster could not price has no row, so it is named apart (usecase 4);
  //   on both arms, since a repo whose only spec is stale sweeps zero rows
  //   a role the roster already priced is named by its row's mark, never a second time here
  const { lines: linesUncosted, withheld } = genRoleModsUncostedReadout(
    { roleDirsPriced: costs.map((one) => dirname(one.pathToSpec)) },
    context,
  );
  // the reach and ownership blocks each close on a blank line, so this one opens on none
  //   and closes on one, like its peers
  const printUncosted = (): void =>
    [...linesUncosted, ...(linesUncosted.length > 0 ? [''] : [])].forEach(
      (line) => console.log(line),
    );

  // each content defect a boot sets aside, owned or linked, is marked and named; a report never
  //   gates, so the arm still exits 0 (`rule.forbid.content-checks-that-halt-enroll`)
  const defects = [
    ...(await getAllRepoThisRoleContentDefects({ cwd })),
    ...(await getAllLinkedRoleContentDefects({}, context)),
  ];
  const linesDefects = asRoleContentDefectReceiptLines(
    { defects, for: 'human' },
    { getIsSweepArmed: () => isRepoStopSweepArmed({ gitroot: cwd }) },
  );
  const printDefects = (): void =>
    [...linesDefects, ...(linesDefects.length > 0 ? [''] : [])].forEach(
      (line) => console.log(line),
    );

  const over = getAllSpecsOverBudget({ costs });
  if (costs.length === 0) {
    console.log(asBootCostSweepSummary({ costs, over, withheld }));
    linesReach.forEach((line) => console.log(line));
    printUncosted();
    printDefects();
    return;
  }

  console.log(asBootCostSweepSummary({ costs, over, withheld }));

  // the width is a property of the ROSTER, never of a row, so it is computed once here and
  // handed down — the same shape `asBootCostReadout` and `asBootSubjectMarginLines` use
  const widthTokens = getOneTokensColumnWidth({
    counts: getAllTokensOfCosts({ costs }),
  });
  const marks = costs.map((one) => ({
    one,
    plan: getOneRoleModMarkForRoleDir({ roleDir: dirname(one.pathToSpec) }),
  }));
  marks.forEach(({ one, plan }) => {
    // a modded role's line carries the [~] modded tag of what its mod does; a defective one, a 👉 tag
    const tagDefects = asRoleContentDefectRowTag({
      defects,
      roleDir: asRoleDirRelOfSpec({ pathToSpec: one.pathToSpec, cwd }),
    });
    console.log(
      `${asBootCostSweepRow({ one, cwd, widthTokens, plan })}${tagDefects}`,
    );

    // each declared subject, as the focus a seat may enroll at (`role::subject`)
    asBootCostSweepSubjectLines({ one, widthTokens }).forEach((line) =>
      console.log(line),
    );
  });
  linesReach.forEach((line) => console.log(line));

  // 🔴 the ownership note follows the reach, because both are DISCLOSURES about the roster
  //    rather than rows of it — the reach bounds which specs were seen, this one bounds which
  //    of them the reader can act on. it prints naught where no spec is linked
  asBootCostSweepOwnershipLines({
    costs,
    // a stale or refused mod is skipped, so its row prices the published boot: no shadow of
    //   the mod is in it to trim
    pathsToSpecModded: marks
      .filter(({ plan }) => isRoleModMarkApplied({ mark: plan }))
      .map(({ one }) => one.pathToSpec),
  }).forEach((line) => console.log(line));

  printUncosted();
  printDefects();
};

/**
 * .what = the flags of a boot's cost
 */
interface BootCostOpts {
  repo?: string;
  role?: string;
  what?: string;
  subject?: string[];
  top?: string;
  all?: boolean;
  ifPresent?: boolean;
  when?: string;
}

/**
 * .what = adds "roles cost": what each role costs, by its boot and by its skills
 * .why = a role takes room in a context, and time and ram on a box. one question, so one command (F92)
 *
 * .note = the skills' half follows where a person asked of a role, or of all. what a spec by its path, one
 *   subject, or a hook asks is of a boot alone
 */
export const invokeRolesCost = ({ command }: { command: Command }): void => {
  const cost = addBootCostCommand({
    command,
    about: 'show what a role costs: its boot, and then its skills',
  });
  cost
    .option(
      '--since <span>',
      'how far back to look at its skills, as PT1H or P30D (default: P7D)',
    )
    .action(async (opts: BootCostOpts & { since?: string }) => {
      const ofBootAlone = [
        ...(opts.what === undefined ? [] : ['--what']),
        ...(opts.subject === undefined ? [] : ['--subject']),
        ...(opts.when === undefined ? [] : ['--when']),
      ];
      if (opts.since !== undefined && ofBootAlone.length > 0)
        ConstraintError.throw(
          `--since cannot be used with ${ofBootAlone.join(' or ')}`,
          {
            since: opts.since,
            passed: ofBootAlone,
            hint: 'a boot has no span. drop --since, or ask of a role: roles cost --role <slug>',
          },
        );
      const told = await emitBootCost({ command: 'roles cost', opts });
      if (!told || ofBootAlone.length > 0) return;

      // a boot is read below the folder it is asked in; skills run in a worktree, found from any dir of it.
      //   outside every repo there is none, and the one line says so, with or without `--since`
      if ((await getGitRepoRootOrNull({ from: process.cwd() })) === null) {
        console.log(
          '🫧 no repo here, so the skills of its roles are not costed',
        );
        return;
      }

      // loaded once it is asked for: the hook that checks each boot at each stop needs none of it
      // .note = each readout of the boot ends blank, so no line is owed between the two halves
      const { emitMechCost } = await import('./emitMechCost');
      await emitMechCost({
        command,
        flags: {
          role: told.kind === 'role' ? told.role : undefined,
          since: opts.since,
        },
      });
    });
};

/**
 * .what = adds "roles boot cost": the boot's half alone
 */
export const invokeRolesBootCost = ({
  bootCommand,
}: {
  bootCommand: Command;
}): void => {
  addBootCostCommand({
    command: bootCommand,
    about: 'show what a boot costs, and where the tokens go',
  }).action(async (opts: BootCostOpts) => {
    await emitBootCost({ command: 'roles boot cost', opts });
  });
};

/**
 * .what = the "cost" subcommand, with the flags that a boot's cost has
 * .why = answers "what does this boot cost, and where does it go?" — for the payload the
 *        boot ACTUALLY emits, counted the way the budget gate counts it
 *
 * 🔴 .note = it reads the boot payload rather than the role DIRECTORY. a walk of the role dir
 *   would cost every file at full content, so it would name files a `ref` never resides and
 *   miss every line of roster and chrome the payload does emit. `roles cost` and `roles boot`
 *   read one render and one counter, so their totals are equal by construction.
 *
 * 🔴 .note = `--all` is an ARM of this command rather than a command of its own. `budget`
 *   names a LIMIT, where the sweep renders a REPORT — and a human who types `roles cost` and
 *   a human who types `roles budget` ask one question, so they get one command.
 */
const addBootCostCommand = (input: {
  command: Command;
  about: string;
}): Command =>
  input.command
    .command('cost')
    .description(input.about)
    .option('--repo <slug>', 'the repository slug for the role')
    .option('--role <slug>', 'the role to cost')
    // two flags, one option — `--what` primary, `--manifest` a live alias. the boot's own
    // contract, verbatim, so a caller who learns one command has learned the other
    .option(
      '--manifest, --what <path>',
      'cost a declared boot.yml instead of a role',
    )
    .option(
      '--subject <slugs>',
      'cost specific subjects (comma-separated or repeated, subject mode only)',
      asSubjectFlagValues,
    )
    // the value constraint rides in the help text, so a caller learns it before a refusal
    // rather than through one (`rule.require.help-on-demand`)
    .option(
      '--top <count>',
      'how many batches to rank — a non-negative integer (default: 10)',
    )
    .option('--all', 'cost every boot spec in this repo, as a roster')
    .option('--if-present', 'exit silently where the role dir is absent')
    .option(
      '--when <caller>',
      `who invoked this, with --all — one of ${WHEN_HOOK_VALUES.join(', ')}`,
    );

/**
 * .what = prints what a boot costs; answers whose it was, or null where it was no role's
 */
const emitBootCost = async ({
  command,
  opts,
}: {
  /** which of the two was asked, so a head and a hint say that one back */
  command: 'roles cost' | 'roles boot cost';
  opts: BootCostOpts;
}): Promise<BootCostOf | null> => {
  // a caller that names itself must name a declared hook event, and only the sweep
  // has a hook arm — refuse loud rather than fall back to the hand-run voice
  if (opts.when !== undefined) {
    if (!isHookWhenValue({ value: opts.when }))
      ConstraintError.throw(
        `--when must be one of ${WHEN_HOOK_VALUES.join(', ')}`,
        {
          when: opts.when,
          hint: 'pass a declared hook caller, or drop --when for a hand run',
        },
      );
    if (!opts.all)
      ConstraintError.throw('--when requires --all', {
        when: opts.when,
        hint: `run \`${command} --all --when ${opts.when}\``,
      });
  }

  if (opts.all) {
    // the sweep picks its own sources and renders one ROW per spec, so it honors no
    // per-payload flag at all. refuse rather than consume one silently
    //
    const flagsRefused = getAllFlagsRefusedBesideAll({ opts });
    if (flagsRefused.length > 0)
      ConstraintError.throw(
        `--all cannot be used with ${asFlagList({ flags: FLAGS_PER_PAYLOAD })}`,
        {
          passed: flagsRefused,
          hint: `run \`${command} --all\` alone, or drop --all to cost one spec`,
        },
      );
    // a hook caller gets the quiet `.this` check
    if (opts.when) {
      await invokeRolesCostForHook({
        isStopHeld: isStopHeldOnce({ env: process.env }),
      });
      return null;
    }

    // a human gets the full roster
    await invokeRolesCostForAll();
    return { kind: 'all' };
  }

  // 🔴 the source contract is the BOOT's own, verbatim — that is what makes the two
  //    commands cost one payload rather than two that must be kept in agreement
  const request = getOneBootSourceRequest({ opts });
  const sourceFound =
    request && getOneBootSource({ ...request, cwd: process.cwd() });
  if (!request || !sourceFound) {
    console.log('🫧 role not present, skipped');
    return null;
  }
  const { from } = request;
  const told: BootCostOf | null =
    'role' in from
      ? { kind: 'role', role: `${from.role.slugRepo}/${from.role.slugRole}` }
      : null;

  // 🔴 the header quotes the `--subject` slice it measured, exactly as the boot halt
  //    does. without it, a narrowed readout and the whole spec's readout head with one
  //    line, and a reader cannot tell which payload a number belongs to
  const subjects = getAllSubjectSlugs({ raw: opts.subject });
  const source: BootSource = {
    ...sourceFound,
    coordinates:
      sourceFound.coordinates + asBootSubjectFlagSuffix({ subjects }),
  };

  const payload = await genBootPayload({
    source,
    subjects: subjects ?? null,
  });
  if (!payload) {
    console.log(`🧢 ${command} ${source.coordinates}`);
    // .note = `🟡`, never `✋`. an empty universe is a LEGITIMATE state — a spec that
    //   curates no resource costs zero, which is a true answer rather than a refusal —
    //   and `✋` binds to `ConstraintError` and exit 2 by the pair law
    //   (`rule.require.unabridged-error-prefix`). the peer `bootRoleResources` renders
    //   this same pair, header and row, so one state reads one way on both commands
    console.log('   └─ 🟡 no resources found — this boot emits naught');
    // it ends blank, as each readout of a boot does
    console.log('');
    return told;
  }

  // the boundary is crossed ONCE, here, and the two counters below receive it —
  // each is a pure compute op (`getOneBrainTokenCounter`). the repo's token memo backs
  // it, so a repeat run over unchanged briefs never builds the encoder
  const countTokens = await getOneBrainTokenCounter({
    memo: { cwd: process.cwd() },
  });
  const counted = calcBootPayloadTokens({ of: payload }, { countTokens });
  const rows = getAllCostRows({ batches: payload.batches }, { countTokens });

  for (const line of asBootCostReadout({
    command,
    payload,
    counted,
    rows,
    source,
    limit: getOneRankLimit({ raw: opts.top, fallback: 10 }),
  }))
    console.log(line);

  // name each content defect the render set aside, as the roster does; a report never
  //   gates (`rule.forbid.content-checks-that-halt-enroll`). it ends blank, as each readout of a
  //   boot does, since the skills' half may follow
  const linesDefects = asRoleContentDefectReceiptLines(
    { defects: payload.defects, for: 'human' },
    { getIsSweepArmed: () => isRepoStopSweepArmed({ gitroot: process.cwd() }) },
  );
  [...linesDefects, ...(linesDefects.length > 0 ? [''] : [])].forEach((line) =>
    console.log(line),
  );
  return told;
};
