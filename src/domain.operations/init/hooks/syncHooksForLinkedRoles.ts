import { HelpfulError, MalfunctionError } from 'helpful-errors';

import type { ActorOndisk } from '@src/domain.objects/ActorOndisk';
import type { BrainSpecifier } from '@src/domain.objects/BrainSpecifier';
import type { ContextCli } from '@src/domain.objects/ContextCli';
import { getAllActorsOndisk } from '@src/domain.operations/actor/enrolled/getAllActorsOndisk';
import { withBrainDirSettingsShield } from '@src/domain.operations/actor/enrolled/withBrainDirSettingsShield';
import { getActorsManifest } from '@src/domain.operations/actor/manifest/getActorsManifest';
import { getBrainsDetectedAndSupplied } from '@src/domain.operations/brains/getBrainsDetectedAndSupplied';
import { getLinkedRolesWithHooks } from '@src/domain.operations/brains/getLinkedRolesWithHooks';
import { isBrainClaudeCode } from '@src/domain.operations/brains/isBrainClaudeCode';
import { setActorSettingsDerived } from '@src/domain.operations/enroll/setActorSettingsDerived';
import { asRepoSlugKind } from '@src/domain.operations/role/asRepoSlugKind';
import { isRoleWantedHere } from '@src/domain.operations/role/isRoleWantedHere';
import { getHomeDir } from '@src/infra/getHomeDir';
import { asErrorClassText } from '@src/utils/asErrorClassText';
import { asTreeBranchLines } from '@src/utils/asTreeBranchLines';
import { isCodeDefectError } from '@src/utils/isCodeDefectError';

import { lstatSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { asEnrolledActorsHookSyncLines } from './asEnrolledActorsHookSyncLines';
import { asHookChangeSummary } from './asHookChangeSummary';
import { asHookChangeTally } from './asHookChangeTally';
import { asHookDiscoveryFaultLines } from './asHookDiscoveryFaultLines';
import { asHookDispatchRepairLines } from './asHookDispatchRepairLines';
import { asHookDispatchSwapLines } from './asHookDispatchSwapLines';
import { asHookFaultFieldLines } from './asHookFaultFieldLines';
import { asHookFaultRows } from './asHookFaultRows';
import { asHookSyncRowLines } from './asHookSyncRowLines';
import { asHookSyncTotalRows } from './asHookSyncTotalRows';
import { getBrainsOfRootHookPass } from './getBrainsOfRootHookPass';
import { getOneHookChangeTally } from './getOneHookChangeTally';
import { getOneHookOrphanCount } from './getOneHookOrphanCount';
import { syncHookDispatchersIntoTarget } from './syncHookDispatchersIntoTarget';
import { syncRoleHooksIntoTarget } from './syncRoleHooksIntoTarget';

/**
 * .what = the one-line header printed below a hook-sync fault set
 *
 * 🔴 it names the CONSEQUENCE, never the operation: an unsynced role hook is what a fault
 *   costs the reader (`rule.require.errors-name-the-fix`).
 *
 * 🔴 `💥` rather than `✋`: a hook-sync fault set is of MIXED owner — a read-only actor dir is
 *   the caller's to fix, an absent brain adapter is ours — and a summary of mixed owners renders
 *   at the harsher one (`rule.forbid.stormcloud-for-errors`). each row still carries its own.
 */
const asHookSyncFailureHeader = (input: { count: number }): string =>
  `💥 MalfunctionError: ${input.count} hook sync ${input.count === 1 ? 'error' : 'errors'} — role hooks may be uninstalled`;

/**
 * .what = syncs brain hooks for linked roles
 * .why = syncs role hook declarations to brain configs (e.g., .claude/settings.json)
 */
export const syncHooksForLinkedRoles = async (
  input: { brains?: BrainSpecifier[] },
  context: ContextCli,
): Promise<{
  /**
   * each fault that may have cost a hook, so a caller fails over any
   */
  errors: Array<{ source: string; error: Error }>;

  /**
   * each role whose package won't load, and whose installed hooks were left as they were. it is
   *   named in the output, and a caller fails over none
   */
  spared: Array<{ source: string; error: Error }>;
}> => {
  const { brains } = input;

  console.log('🔭 search for linked roles with hooks...');

  // track all errors for return
  //
  // 🟡 .note = DELIBERATE MUTATION — `errors` grows by `push` across each phase below
  //   (discover, per-brain sync, per-actor sync). a fault in one phase never stops the next,
  //   so the list collects across them all and is returned once at the end
  const errors: Array<{ source: string; error: Error }> = [];

  // get linked roles with hooks
  const { roles, errors: discoverErrors } = await getLinkedRolesWithHooks(
    { rolesHeld: null },
    context,
  );

  // part the roles whose package is broken for now from the rest
  //
  // 🔴 a package that won't load says naught of its roles' hooks, so the hooks of each one this
  //   repo still asks for stay as they were: a prune there would drop a guard over a bad release
  const faultsSpared = discoverErrors.filter((one) =>
    isRoleHooksSpared({ fault: one, gitroot: context.gitroot }),
  );
  const spared = faultsSpared.map((one) => ({
    source: `discover:${one.repoSlug}/${one.roleSlug}`,
    error: one.error,
  }));

  // report discover errors loud and proud
  if (discoverErrors.length > 0) {
    console.log('');
    asHookDiscoveryFaultLines({
      faults: discoverErrors,
      spared: faultsSpared,
    }).forEach((line) => console.log(line));
    for (const one of discoverErrors)
      if (!faultsSpared.includes(one))
        errors.push({
          source: `discover:${one.repoSlug}/${one.roleSlug}`,
          error: one.error,
        });
  }

  // the brains the root pass targets, by detection unless named
  //
  // .note = the brains are detected BEFORE the shield opens: the shield puts a real
  //   settings.json in claude's slot, which detection would read as a claude repo
  // .note = a detected brain no installed package supplies is skipped; a named one is not
  //
  // 🔴 under `.agent/actors.yml` claude is left out of the root pass: the repo actor there is a
  //   declared actor, narrowed to its own roles by the actor pass below, which derives every
  //   actor's claude hooks from the linked roles' union. a root write of the whole union into
  //   its file would hand its clones a peer's hooks (inventory.of=requirements.case=9)
  // 🔴 the manifest is read from the git root, as every other read of one init run does — a
  //   read from the cwd would miss it from a subdir, and the root pass would leak the union
  const brainsDetected =
    brains ?? (await getBrainsDetectedAndSupplied(context));
  const brainsTarget = getBrainsOfRootHookPass({
    brains: brainsDetected,
    isManifestDeclared: !!getActorsManifest({ repoPath: context.gitroot }),
  });
  const isClaudeCodeTargeted = brainsTarget.some((brain) =>
    isBrainClaudeCode({ brain }),
  );

  // no role holds a hook: still repair a corrupt manifest and settle the root's dispatchers, since
  //   a `*` wire left at an absent or corrupt manifest refuses every tool until this sync runs
  if (roles.length === 0) {
    console.log('');
    console.log('🫧 no roles with hooks found');
    const settleRoot = () =>
      syncHookDispatchersIntoTarget(
        { brains: brainsTarget, configTargetDir: null },
        context,
      );
    const settled = isClaudeCodeTargeted
      ? await withRepoBrainDirShield({ repoPath: context.cwd }, settleRoot)
      : await settleRoot();
    const lines = [
      ...asHookDispatchRepairLines({ repairs: settled.repairs }),
      ...asHookDispatchSwapLines({ swaps: settled.swaps }),
      ...asTreeBranchLines({
        rows: asHookFaultRows({
          faults: settled.faults.map(({ error }) => ({
            source: 'root',
            error,
          })),
        }),
        indent: '   ',
      }),
    ];
    if (lines.length > 0) {
      console.log('');
      lines.forEach((line) => console.log(line));
    }
    console.log('');
    for (const { error } of settled.faults)
      errors.push({ source: 'sync:root', error });
    if (settled.faults.length > 0)
      console.log(asHookSyncFailureHeader({ count: errors.length }));
    return { errors, spared };
  }

  // report found roles with tree structure, under a header of its own where a fault tree came first
  if (discoverErrors.length > 0) {
    console.log('');
    console.log('🔭 found the hooks of the rest');
  }
  asTreeBranchLines({
    rows: roles.map((role) => `${role.repo}/${role.slug}`),
    indent: '   ',
  }).forEach((line) => console.log(line));

  // build set of linked authors for orphan detection; a role whose hooks stay is no orphan
  const authorsDesired = new Set([
    ...roles.map((role) => `repo=${role.repo}/role=${role.slug}`),
    ...faultsSpared.map((one) => `repo=${one.repoSlug}/role=${one.roleSlug}`),
  ]);

  console.log('');
  console.log('🪝 apply hooks to brains...');

  // prune orphans, then sync every role into the repo actor's brains. the root write meets
  // the same fs and classified faults an actor's does, so it takes the same allowlist:
  // reported and tallied, while the sweep continues to the actors (`isActorHookSyncFault`)
  //
  // 🔴 an adapter that predates the layout writes `<repo>/.claude/settings.json` by name — an
  //   arrow to the human's home settings — so the pair runs inside the shield, which keeps
  //   that write in the repo
  const syncIntoRoot = () =>
    syncRoleHooksIntoTarget(
      { authorsDesired, roles, brains: brainsTarget, configTargetDir: null },
      context,
    );
  const {
    repairs,
    pruneResult,
    syncResult,
    swaps,
    faults: faultsForRoot,
  } = isClaudeCodeTargeted
    ? await withRepoBrainDirShield({ repoPath: context.cwd }, syncIntoRoot)
    : await syncIntoRoot();
  const errorsForRoot = faultsForRoot.map(({ error }) => ({
    source: 'root',
    error,
  }));
  for (const line of asTreeBranchLines({
    rows: asHookFaultRows({ faults: errorsForRoot }),
    indent: '   ',
  }))
    console.log(line);
  for (const err of errorsForRoot)
    errors.push({ source: `sync:${err.source}`, error: err.error });

  // tally results
  const totalOrphansRemoved = getOneHookOrphanCount({
    removed: pruneResult.removed,
  });
  const {
    created: totalCreated,
    updated: totalUpdated,
    deleted: totalDeleted,
  } = getOneHookChangeTally({ applied: syncResult.applied });

  // collect all output lines for tree structure
  //
  // 🟡 .note = DELIBERATE MUTATION — `outputLines` grows across two loops (applied, then
  //   failed), whose rows interleave a push to `errors`; the tree renders once both are done
  const outputLines: Array<{ head: string; leaves: string[] }> = [];

  for (const applied of syncResult.applied) {
    // report each application with changes
    const changes = asHookChangeSummary(
      getOneHookChangeTally({ applied: [applied] }),
    );
    if (changes) {
      outputLines.push({
        head: `${applied.role.repo}/${applied.role.slug} → ${applied.brain}: ${changes}`,
        leaves: [],
      });
    }
  }

  // collect sync errors
  for (const err of syncResult.errors) {
    // the CLASS rides the row, never a lone glyph — a glyph cannot be grepped and the class is
    // the actionable token (`rule.require.unabridged-error-prefix`). `asErrorClassText` reads it
    // off the error rather than asserts one, so a caller-fixable adapter fault is not relabelled.
    // the error's fields ride as leaves, so a refusal names what it refused and its fix
    outputLines.push({
      head: `✗ ${err.role.repo}/${err.role.slug} → ${err.brain}: ${asErrorClassText({ error: err.error })}`,
      leaves: asHookFaultFieldLines({ error: err.error }),
    });
    errors.push({
      source: `sync:${err.role.repo}/${err.role.slug}→${err.brain}`,
      error: err.error,
    });
  }

  // output with tree structure
  asHookSyncRowLines({ rows: outputLines, indent: '   ' }).forEach((line) =>
    console.log(line),
  );

  // the dispatcher shape the swap wrote, where it wrote one: `N rules → M dispatchers`, and the
  //   role hooks that left the settings, so a first sync never reads as `no changes needed`
  //   a manifest rewritten past corrupt rows prints first, so the rows it cost are named above
  //   the shape the sync then wrote
  const swapLines = [
    ...asHookDispatchRepairLines({ repairs }),
    ...asHookDispatchSwapLines({ swaps }),
  ];
  if (swapLines.length > 0) {
    console.log('');
    swapLines.forEach((line) => console.log(line));
  }

  // summary
  const hasRuleChanges =
    totalCreated > 0 ||
    totalUpdated > 0 ||
    totalDeleted > 0 ||
    totalOrphansRemoved > 0;
  const hasChanges = hasRuleChanges || swapLines.length > 0;
  console.log('');
  if (hasRuleChanges) {
    const summaryLines = asHookSyncTotalRows({
      created: totalCreated,
      updated: totalUpdated,
      deleted: totalDeleted,
      orphansRemoved: totalOrphansRemoved,
    });
    console.log('✨ hooks');
    for (const line of asTreeBranchLines({ rows: summaryLines, indent: '   ' }))
      console.log(line);
  }

  // a clean sync that moved no hook says so once, as a subbranch (rule.forbid.colons-in-stdout)
  const countRootFaults = syncResult.errors.length + errorsForRoot.length;
  if (!hasChanges && countRootFaults === 0) {
    console.log('✨ hooks');
    console.log('   └─ no changes needed');
  }
  // close the summary only where one printed, so a fault-only run leaves one blank, not two
  if (hasRuleChanges || (!hasChanges && countRootFaults === 0)) console.log('');

  // derive every enrolled actor's settings.of.repo.json from the repo actor's, narrowed
  // to THAT actor's own roles — the same derivation enroll runs at spawn, so an
  // actor's settings never drift from the repo actor's, and never carry a hook of a
  // role the actor was not enrolled in (usecase.9)
  //
  // 🔴 never a second sync into each actor's brain dir: there `settings.json` is the grove
  //   arrow into the human's home settings, so a write by that name would land the roles'
  //   hooks in `~/.claude/settings.json` (inventory.of=requirements.case=9)
  //
  // 🟡 .note = the repo actor is included: this pass is init's one writer of its
  //   `claudeMdExcludes` (enroll writes them only at spawn). with no manifest its hooks come
  //   back unchanged; under `.agent/actors.yml` it narrows from the linked roles' union like
  //   every other actor, and only its authorless hooks merge back
  // 🟡 .note = the actors and their settings are read from the git root, as the gate above
  //   reads the manifest — a subdir run must derive the same actors a root run does
  const actorsEnrolled = getAllActorsOndisk({ repoPath: context.gitroot });
  if (actorsEnrolled.length > 0) {
    // derive each actor's settings, one at a time and in order; a fault is collected, so one
    //   broken actor never skips the rest. the actor row carries the SAME +N/~N/-N summary
    //   the brain rows do (rule.forbid.snapshot-visual-blemishes: the two rows share a shape)
    const actorRows: Parameters<
      typeof asEnrolledActorsHookSyncLines
    >[0]['actors'] = [];
    // .note = deliberate mutation — the actors derive one at a time, in order, so the rows
    //   print in the order the actors were read; the list is local to this block
    for (const actor of actorsEnrolled) {
      const { outcome, upgrades, fault } =
        await getOneEnrolledActorSettingsOutcome({
          actor,
          repoPath: context.gitroot,
        });
      if (fault)
        errors.push({ source: `sync:actor=${actor.exid}`, error: fault });
      actorRows.push({
        actorExid: actor.exid,
        outcome,
        upgrades,
        hint: asErrorHintOrNull({ error: fault }),
      });
    }
    asEnrolledActorsHookSyncLines({ actors: actorRows }).forEach((line) =>
      console.log(line),
    );
    console.log('');
  }

  // the ONE header a fault set gets, owned here and printed once, after every phase has
  //   reported its own rows in place. a caller (`invokeInit`, `execUpgrade`) reads `errors`
  //   for its exit code and prints no second header (`rule.forbid.friction-hazards`)
  if (errors.length > 0)
    console.log(asHookSyncFailureHeader({ count: errors.length }));

  return { errors, spared };
};

/**
 * .what = whether a role that discovery could not read has its installed hooks left alone
 * .why = only a package that could not be read, of a role still wanted here, leaves open what
 *   that role declares. a role absent from a registry that was read has its answer: it is gone
 */
const isRoleHooksSpared = (input: {
  fault: Awaited<ReturnType<typeof getLinkedRolesWithHooks>>['errors'][number];
  gitroot: string;
}): boolean => {
  const { repoSlug, roleSlug, phase } = input.fault;
  if (phase === 'find') return false;
  if (asRepoSlugKind({ slug: repoSlug }) !== 'package') return false;
  return isRoleWantedHere({
    ref: { repo: repoSlug, role: roleSlug },
    gitroot: input.gitroot,
  });
};

/**
 * .what = derive one enrolled actor's settings, and settle it into the shape its report row
 *   reads: the change summary or the fault, and the fault itself (always an Error) for the
 *   caller's error list
 * .why = a fault is collected, never thrown, so one broken actor never skips the rest
 */
const getOneEnrolledActorSettingsOutcome = async (input: {
  actor: ActorOndisk;
  repoPath: string;
}): Promise<{
  outcome: { changes: string } | { error: Error };
  upgrades: { excludes: { dropped: string[] } };
  fault: Error | null;
}> => {
  try {
    const derived = await setActorSettingsDerived(input);
    const tally = asHookChangeTally(derived.hooks);
    const changes = asHookChangeSummary({
      created: tally.created.length,
      updated: tally.updated.length,
      deleted: tally.deleted.length,
    });
    // what the derivation upgraded in the prior settings, by noun, then by state
    const upgrades = {
      excludes: {
        dropped: derived.excludes.before.filter(
          (pattern) => !derived.excludes.after.includes(pattern),
        ),
      },
    };
    return { outcome: { changes }, upgrades, fault: null };
  } catch (error) {
    // an allowlist: a classed or fs fault is this actor's row; a code defect surfaces loud
    if (isCodeDefectError({ error })) throw error;
    const fault =
      error instanceof Error
        ? error
        : new MalfunctionError('actor settings derivation rejected', {
            actorExid: input.actor.exid,
            reason: error,
            hint: 'rerun `rhx init --hooks`; if it fails again, report this output as a rhachet bug',
          });
    return {
      outcome: { error: fault },
      upgrades: { excludes: { dropped: [] } },
      fault,
    };
  }
};

/**
 * .what = run logic inside the settings shield of the brain dir `<repo>/.claude` reaches,
 *         when that dir is in the layout; else run it bare
 * .why = the arrow is the only way an adapter's write by name can reach the grove
 */
const withRepoBrainDirShield = async <T>(
  input: { repoPath: string },
  logic: () => Promise<T>,
): Promise<T> => {
  // resolve `<repo>/.claude` once, then probe and shield that one dir — so a swap of the
  //   reach path between the probe and the shield cannot point them at two different dirs
  const brainDir = getRealpathOrNull({
    path: join(input.repoPath, '.claude'),
  });
  // 🔴 the layout reach path is the signal, never the grove arrow: a box with no
  //   `~/.claude/settings.json` has no arrow, and there an old adapter's write by name
  //   would land in a real `settings.json` the clone never reads
  const isLayoutReach =
    isSymlinkAt({ path: join(input.repoPath, '.claude') }) ||
    (!!brainDir && isSymlinkAt({ path: join(brainDir, 'settings.json') }));
  if (!brainDir || !isLayoutReach) return logic();
  return withBrainDirSettingsShield(
    { repoPath: input.repoPath, brainDir, home: getHomeDir() },
    logic,
  );
};

/**
 * .what = a path's realpath, or null when it is absent
 * .note = only ENOENT means absent; every other errno surfaces (failhide)
 */
const getRealpathOrNull = (input: { path: string }): string | null => {
  try {
    return realpathSync(input.path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === 'ENOENT') return null;
    throw error;
  }
};

/**
 * .what = the `hint` a HelpfulError carries, or null
 * .why = an actor row names the fault's class; the hint beneath it names the fix
 */
const asErrorHintOrNull = (input: { error: Error | null }): string | null => {
  if (!(input.error instanceof HelpfulError)) return null;
  const hint: unknown = input.error.metadata?.hint;
  return typeof hint === 'string' ? hint : null;
};

/**
 * .what = whether a symlink sits at a path (absent reads as no)
 */
const isSymlinkAt = (input: { path: string }): boolean =>
  !!lstatSync(input.path, { throwIfNoEntry: false })?.isSymbolicLink();
