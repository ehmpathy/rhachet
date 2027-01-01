import type { BrainSlug } from '@src/domain.objects/BrainSlug';
import type { ContextCli } from '@src/domain.objects/ContextCli';
import { getBrainOndiskDir } from '@src/domain.operations/actor/enrolled/getBrainOndiskDir';
import { getOneRepoActorOndiskDir } from '@src/domain.operations/actor/enrolled/getOneRepoActorOndiskDir';
import { getActorsManifestPath } from '@src/domain.operations/actor/manifest/getActorsManifest';
import { asBrainDirBootFailureLines } from '@src/domain.operations/boot/asBrainDirBootFailureLines';
import { asBrainDirBootScopeLabel } from '@src/domain.operations/boot/asBrainDirBootScopeLabel';
import { asBrainDirSyncReportLines } from '@src/domain.operations/boot/asBrainDirSyncReportLines';
import { asRoleBootsSkippedLines } from '@src/domain.operations/boot/asRoleBootsSkippedLines';
import { asRoleContentDefectReceiptLines } from '@src/domain.operations/boot/asRoleContentDefectReceiptLines';
import { asRoleContentDefectsUnique } from '@src/domain.operations/boot/asRoleContentDefectsUnique';
import { getSupportedBrainCommand } from '@src/domain.operations/brain/getSupportedBrainCommand';
import { isRepoStopSweepArmed } from '@src/domain.operations/brains/isRepoStopSweepArmed';
import { assertBrainCliVersionFloor } from '@src/domain.operations/enroll/assertBrainCliVersionFloor';
import type { InitStepFault } from '@src/domain.operations/init/InitStepFault';
import { asRoleModViewsChangedReadout } from '@src/domain.operations/mods/asRoleModViewsChangedReadout';

import { existsSync } from 'node:fs';
import { relative } from 'node:path';
import { asBootGuardReportLines } from './asBootGuardReportLines';
import { asExitCodeForBrainDirSyncFailures } from './asExitCodeForBrainDirSyncFailures';
import { findsertRepoThisRolesBootGuard } from './findsertRepoThisRolesBootGuard';
import { syncBootsForBrainDirs } from './syncBootsForBrainDirs';

/**
 * .what = the brain whose cli reads `<repo>/.claude`
 * .why = the repo brain dir is the config dir an UNENROLLED cli loads, and that cli is
 *   the reader of every corpus this sweep writes. so the floor this sweep holds is that
 *   reader's floor — a distinct fact from the brain an `enroll` falls back to, which is
 *   the enrolled clone's (`define.brain-dir-repo-vs-actor`)
 */
const REPO_BRAIN_DIR_READER: BrainSlug = 'claude';

/**
 * .what = sync every brain dir, print one treestruct per brain dir this run CHANGED and one
 *         named failure per corpus not written, and return the exit code the caller owes
 * .why = init, upgrade and roles link each end the same way; one call keeps their output
 *        and their exit codes identical
 *
 * .note = a sync that changed naught prints naught. success is not news — either it halts,
 *   or it is silent — and every line here sits between two adjacent treestructs, so a
 *   census nobody acts on reads as debug chatter (`rule.require.treestruct-output`)
 *
 * .note = `repoActorRendered` gates the hook sync of an upgrade. an init syncs its hooks either way
 * .note = `broke`: each boot not written, told here already, for the next stop to tell too
 */
export const syncAndReportBrainDirBoots = async (
  input: {
    repoPath: string;
    env: NodeJS.ProcessEnv;
  },
  context: ContextCli,
): Promise<{
  exitCode: 0 | 1 | 2;
  repoActorRendered: boolean;
  broke: InitStepFault[];
}> => {
  // a cli below the floor lacks the claudeMdExcludes and dynamic-section flags the boot
  // rests on, so it would load the WRONG corpus in silence. refuse before the write, in
  // the same shape an enroll refuses before the spawn (F2)
  //
  // an ABSENT cli is permitted here, and only here: this sweep writes a corpus for a LATER
  // reader, so with no cli on this host there is no reader, the floor binds nobody, and a
  // refusal would block an otherwise-correct write (a ci box that installs no cli, above all)
  assertBrainCliVersionFloor({
    bin: getSupportedBrainCommand({ brain: REPO_BRAIN_DIR_READER }).command,
    env: input.env,
    onAbsent: 'permit',
  });

  // findsert the repo's own boot guards BEFORE the render, so the render reads the budget.
  //   one treestruct per role whose guard was created
  const guardsCreated = await findsertRepoThisRolesBootGuard({
    repoPath: input.repoPath,
  });
  for (const created of guardsCreated)
    console.log([...asBootGuardReportLines({ created }), ''].join('\n'));

  const {
    renders,
    failures,
    symlink,
    settingsReplaced,
    excludesDropped,
    defectsDeclared,
    modsChanged,
    modsReverted,
    modsSkipped,
    modsUnplaced,
  } = await syncBootsForBrainDirs({ repoPath: input.repoPath }, context);

  // a rewritten modded view reaches a live clone only on re-enroll; say so, once (usecase 8).
  //   each skipped mod is named with its fix, and so is a mod no linked role carries; the init
  //   never exits 2 on one (F01), since it runs inside every install
  const linesMods = asRoleModViewsChangedReadout({
    roles: modsChanged,
    reverted: modsReverted,
    skipped: modsSkipped,
    unplaced: modsUnplaced,
  });
  if (linesMods.length > 0) {
    for (const line of linesMods) console.log(line);
    console.log('');
  }

  // one treestruct per brain dir this run CHANGED, on stdout. only the repo actor's render has a
  //   `<repo>/.claude` link beneath it; an actor's brain dir is reached by its own path
  const repoActorBrainDirRel = relative(
    input.repoPath,
    getBrainOndiskDir({
      actorDir: getOneRepoActorOndiskDir({ repoPath: input.repoPath }),
    }),
  );
  //
  // 🌊 each tree closes on its own blank line, as every other block of this pipeline does
  //   (`execRoleLink`, the role delta, `🔭` hooks, `✨` summary). the next root then opens
  //   clean whether it is a second brain dir, the `🔭` hook sweep, or a `💡` tip — and a
  //   no-op tree prints naught, blank included, so silence stays silent
  const isManifestRepo = existsSync(
    getActorsManifestPath({ repoPath: input.repoPath }),
  );
  for (const render of renders) {
    const lines = asBrainDirSyncReportLines({
      render,
      symlink: render.scope.kind === 'repo' ? symlink : null,
      settingsReplaced: render.scope.kind === 'repo' ? settingsReplaced : [],
      excludesDropped: render.scope.kind === 'repo' ? excludesDropped : [],
      repoActorBrainDirRel,
      isManifestRepo,
    });
    if (lines.length === 0) continue;
    for (const line of lines) console.log(line);
    console.log('');
  }

  // each content defect a render set aside, once, on stderr, in render order then declared
  //   actor order; the render still wrote its corpus (`rule.forbid.content-checks-that-halt-enroll`)
  asRoleContentDefectReceiptLines(
    {
      defects: asRoleContentDefectsUnique({
        defects: [
          ...renders.flatMap((render) => render.defects),
          ...defectsDeclared,
        ],
      }),
      // a rerender (`init`, `upgrade`, `roles link`) is run by whoever repairs the repo, and births
      //   no clone, so its receipt names none
      for: 'human',
    },
    {
      getIsSweepArmed: () => isRepoStopSweepArmed({ gitroot: input.repoPath }),
    },
  ).forEach((line) => console.error(line));

  // one named failure per corpus not written, on stderr
  for (const failure of failures)
    for (const line of asBrainDirBootFailureLines({ failure }))
      console.error(line);

  // and each role that a boot was written without
  for (const line of asRoleBootsSkippedLines({ renders })) console.error(line);

  // a role left out, or a drift not written, was named above, and fails no one: each boot is there
  return {
    exitCode: asExitCodeForBrainDirSyncFailures({ failures }),
    repoActorRendered: !failures.some(
      (failure) => failure.scope.kind === 'repo',
    ),
    broke: failures.flatMap(({ scope, cause }) => [
      {
        step: `the boot of ${asBrainDirBootScopeLabel({ scope })}`,
        error: cause,
      },
    ]),
  };
};
