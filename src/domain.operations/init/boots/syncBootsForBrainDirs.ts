import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { RoleContentDefect } from '@src/domain.objects/RoleContentDefect';
import { REPO_ACTOR_EXID } from '@src/domain.operations/actor/enrolled/constants';
import { getOneRepoActorExid } from '@src/domain.operations/actor/enrolled/getOneRepoActorExid';
import { getAllRepoActorRoleRefs } from '@src/domain.operations/actor/manifest/getAllRepoActorRoleRefs';
import type { BrainDirSyncSymlink } from '@src/domain.operations/boot/asBrainDirSyncReportLines';
import type {
  BrainDirBootFailure,
  BrainDirBootRender,
} from '@src/domain.operations/boot/BrainDirBootRender';
import { setDeltaActorsOndisk } from '@src/domain.operations/enroll/setDeltaActorsOndisk';
import { getAllLinkedRoleRefs } from '@src/domain.operations/role/getAllLinkedRoleRefs';
import { isCodeDefectError } from '@src/utils/isCodeDefectError';

import { asBrainDirSyncResult } from './asBrainDirSyncResult';
import { asRepoActorBrainDirOutcome } from './asRepoActorBrainDirOutcome';
import { asRoleSlugsOfRefs } from './asRoleSlugsOfRefs';
import { setDeclaredActorsOndisk } from './setDeclaredActorsOndisk';
import { setRepoActorBrainDir } from './setRepoActorBrainDir';
import { syncActiveActorBrainDirs } from './syncActiveActorBrainDirs';

/**
 * .what = render the repo actor's brain dir, then each active actor's brain dir
 * .why = init, upgrade and roles link each change the linked set or its content, so each
 *        re-renders every corpus that set feeds
 *
 * .note = the linked set is read once, so the repo actor and the others see one set
 * .note = a repo actor failure is collected and the actor sweep still runs; a broken repo
 *         actor never skips a healthy actor
 * .note = `symlink` names what this sync did to `<repo>/.claude` — the effect, and what it
 *         moved and dropped. it is null on a repo actor failure, where no link was made
 * .note = `settings` names what the repo actor's settings layout findsert did; null on a
 *         repo actor failure
 * .note = `defectsDeclared` names each content defect a declared actor's re-derive render set
 *         aside, in actor order; that render is no member of `renders`, so the caller adds
 *         them to its one receipt
 * .note = `modsChanged` names each role whose modded view this sync rewrote, so the caller
 *         can tell the author that live clones keep their prior boot (usecase 8)
 * .note = `modsReverted` names each role whose mod is gone, now returned to its published form
 * .note = `modsSkipped` names each mod a role carries that the render skipped, with its fault
 * .note = `modsUnplaced` names each mod refused before it found its role, which no boot will
 *         raise, so the caller names it (usecase 6)
 * .note = `symlinkPrior` is what an earlier layout step of this same run did to the link
 *         (`setRepoActorBrainDirLayout`, before the role inits). this sync then finds the
 *         link in place, so the earlier effect is the one the report names
 */
export const syncBootsForBrainDirs = async (
  input: { repoPath: string; symlinkPrior?: BrainDirSyncSymlink | null },
  context: ContextCli,
): Promise<{
  renders: BrainDirBootRender[];
  failures: BrainDirBootFailure[];
  symlink: BrainDirSyncSymlink | null;
  settings: ReturnType<typeof asRepoActorBrainDirOutcome>['settings'];
  defectsDeclared: RoleContentDefect[];
  modsChanged: string[];
  modsReverted: string[];
  modsSkipped: Array<{ role: string; error: Error }>;
  modsUnplaced: Array<{ role: string; error: Error }>;
}> => {
  // each modded view is put in step with its mod first, so every render below reads it; a
  //   refused mod is skipped by the render of each actor that carries its role (F13).
  //   the mods graph loads here, at call time, so a caller that imports this module for
  //   its help or its plan never pays for it (rule.require.thinnest-import-path)
  const { syncRoleModdedViews } = await import(
    '../../mods/syncRoleModdedViews'
  );
  const {
    changed: modsChanged,
    reverted: modsReverted,
    skipped: modsSkipped,
    unplaced: modsUnplaced,
  } = await syncRoleModdedViews({}, context);
  const refsLinked = getAllLinkedRoleRefs({}, context);

  // the repo actor's roles — every linked role, or the `ambient:` actor's under a manifest. a
  //   throw (a declared role not linked yet, an invalid manifest) is collected under the repo
  //   scope with the repo actor sync below, never raised: `roles link` and `upgrade` reach here
  //   with no plan, after their writes
  const [refsAmbientSettled] = await Promise.allSettled([
    getAllRepoActorRoleRefs({ refsLinked }, context),
  ]);
  const refsAmbient =
    refsAmbientSettled.status === 'fulfilled' ? refsAmbientSettled.value : null;

  // the repo actor's brain dir; a throw is collected under the repo scope
  const [repoActorSettled] = await Promise.allSettled([
    refsAmbient
      ? setRepoActorBrainDir(
          { repoPath: input.repoPath, refsLinked: refsAmbient },
          context,
        )
      : Promise.reject(
          refsAmbientSettled.status === 'rejected'
            ? refsAmbientSettled.reason
            : null,
        ),
  ]);
  const repoActorOutcome = asRepoActorBrainDirOutcome({
    settled: repoActorSettled,
    actorExid: getOneRepoActorExidOrMain({ repoPath: input.repoPath }),
  });

  // each delta actor re-derives its roles from the ambient set it stands over, so the sweep
  //   below renders it from its fresh roles (`inventory.of=requirements.case=2`). with no
  //   ambient set read, there is naught to re-derive from: the repo failure above names why
  const deltaOutcome = refsAmbient
    ? await setDeltaActorsOndisk({
        repoPath: input.repoPath,
        rolesAmbient: asRoleSlugsOfRefs({ refs: refsAmbient }),
        rolesLinked: asRoleSlugsOfRefs({ refs: refsLinked }),
      })
    : { failures: [] };

  // each declared actor of `.agent/actors.yml` re-derives from the manifest as it reads now,
  //   so an edit to an actor's roles reaches its dir at init (the sync invariant)
  const declaredOutcome = refsAmbient
    ? await setDeclaredActorsOndisk(
        {
          repoPath: input.repoPath,
          refsLinked,
          rolesAmbient: asRoleSlugsOfRefs({ refs: refsAmbient }),
        },
        context,
      )
    : { failures: [], defects: [] };

  // each active actor; its own failures are already collected per scope
  const actorOutcome = await syncActiveActorBrainDirs(
    { repoPath: input.repoPath, refsLinked },
    context,
  );

  // the repo actor leads, then each actor in order
  const repoActorResult = asBrainDirSyncResult({
    outcomes: [repoActorOutcome],
  });
  return {
    renders: [...repoActorResult.renders, ...actorOutcome.renders],
    failures: asFailuresWithEnumerationOnce({
      failures: [
        ...repoActorResult.failures,
        ...deltaOutcome.failures,
        ...declaredOutcome.failures,
        ...actorOutcome.failures,
      ],
    }),
    symlink: asSymlinkOfRun({
      prior: input.symlinkPrior ?? null,
      now: repoActorOutcome.symlink,
    }),
    settings: repoActorOutcome.settings,
    defectsDeclared: declaredOutcome.defects,
    modsChanged,
    modsReverted,
    modsSkipped,
    modsUnplaced,
  };
};

/**
 * .what = the repo actor's exid, or main's where the manifest cannot be read
 * .why = it only labels the repo scope of a failure; an unreadable manifest is that failure,
 *   so the label must not throw in its place
 */
const getOneRepoActorExidOrMain = (input: { repoPath: string }): string => {
  try {
    return getOneRepoActorExid(input);
  } catch (error) {
    if (isCodeDefectError({ error })) throw error;
    return REPO_ACTOR_EXID;
  }
};

/**
 * .what = what this run did to `<repo>/.claude`, across its two layout steps
 * .why = when the step before the role inits made or moved the link, the sync after them
 *   finds it in place; the report must still say what the run did
 * .note = a failed sync (null) stays null: the failure is what the report names
 */
const asSymlinkOfRun = (input: {
  prior: BrainDirSyncSymlink | null;
  now: BrainDirSyncSymlink | null;
}): BrainDirSyncSymlink | null => {
  if (input.now === null) return null;
  if (input.prior === null) return input.now;
  if (input.prior.effect === 'FOUND') return input.now;
  if (input.now.effect !== 'FOUND') return input.now;
  return input.prior;
};

/**
 * .what = the failures, with at most one under the `actors` scope
 * .why = the delta sync and the actor sweep each enumerate the same actors dir, so one
 *   unreadable dir would otherwise report twice. the first report is kept
 */
const asFailuresWithEnumerationOnce = (input: {
  failures: BrainDirBootFailure[];
}): BrainDirBootFailure[] => {
  const enumeration = input.failures.find(
    (failure) => failure.scope.kind === 'actors',
  );
  return input.failures.filter(
    (failure) => failure.scope.kind !== 'actors' || failure === enumeration,
  );
};
