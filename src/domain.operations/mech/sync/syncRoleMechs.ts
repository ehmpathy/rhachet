import type { IsoTimeStamp } from 'iso-time';

import { daoMechKindsLeftOut } from '@src/access/daos/daoMechKindsLeftOut';
import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import { getAllMechSlicesCompiled } from '@src/domain.operations/mech/budget/getAllMechSlicesCompiled';
import { setMechBudgetsFile } from '@src/domain.operations/mech/budget/setMechBudgetsFile';
import { asPathWithoutMechRefuse } from '@src/domain.operations/mech/invocation/asPathWithoutMechRefuse';
import { setMechInvocationsLostReaped } from '@src/domain.operations/mech/invocation/setMechInvocationsLostReaped';
import {
  type MechInvocationWalled,
  setMechInvocationsWalled,
} from '@src/domain.operations/mech/invocation/setMechInvocationsWalled';
import {
  delMechKeeperBoxesOfGone,
  type MechBoxOfGone,
  type MechBoxOfGoneLeft,
} from '@src/domain.operations/mech/keepers/delMechKeeperBoxesOfGone';
import { MECH_KEEPER_ENGINES } from '@src/domain.operations/mech/keepers/engines/MECH_KEEPER_ENGINES';
import { genContextMechKeeper } from '@src/domain.operations/mech/keepers/genContextMechKeeper';
import {
  type MechKeeperBoxesOfReach,
  setMechKeeperBoxesOfReach,
} from '@src/domain.operations/mech/keepers/setMechKeeperBoxesOfReach';
import { delMechQuarantineOrdersOfGone } from '@src/domain.operations/mech/quarantine/delMechQuarantineOrdersOfGone';
import { getAllMechQuarantinedClonesGone } from '@src/domain.operations/mech/quarantine/getAllMechQuarantinedClonesGone';
import type { MechQuarantineFound } from '@src/domain.operations/mech/quarantine/getAllMechQuarantineOrdersPicked';
import { delMechTreesOfGone } from '@src/domain.operations/mech/tree/delMechTreesOfGone';
import { genMechTreePlaces } from '@src/domain.operations/mech/tree/genMechTreePlaces';
import { delMechUnitsOfGone } from '@src/domain.operations/mech/triggs/units/delMechUnitsOfGone';
import {
  type MechUnitsSynced,
  syncMechUnits,
} from '@src/domain.operations/mech/triggs/units/syncMechUnits';
import {
  type GitOperationMidway,
  getOneGitOperationMidway,
} from '@src/infra/git/getOneGitOperationMidway';

import {
  asMechChoicesOfRepo,
  type MechChoicesOfRepo,
} from './asMechChoicesOfRepo';
import type { MechKindsAsked } from './asMechKindsOfFlag';

/**
 * .what = what an init did for the mechs of a worktree's roles
 */
export interface RoleMechsSynced {
  kinds: MechKindsAsked;

  /** what git was midway through, on a commit no one chose; null for naught */
  git: GitOperationMidway | null;
  faults: MechManifestFault[];

  /** null where the budgets couldn't be read */
  choices: MechChoicesOfRepo | null;

  /** the crons' and socks' invocations that began with no wall, and are under one from here on */
  walled: MechInvocationWalled[];

  /** null where that step broke */
  units: MechUnitsSynced | null;

  /** the keepers' boxes here that a look shut */
  boxes: MechKeeperBoxesOfReach;

  /** the keepers' boxes whose keeper is gone; `spared` is each that git, midway, only has out of view */
  boxesOfGone: {
    gone: MechBoxOfGone[];
    left: MechBoxOfGoneLeft[];
    spared: MechBoxOfGone[];
  };

  /** the quarantines that were for a clone alone, and that clone is gone */
  lifted: MechQuarantineFound[];

  /** what worktrees that are gone left on this box, and why some of it is there yet */
  unitsOfGone: Awaited<ReturnType<typeof delMechUnitsOfGone>>;
  treesOfGone: Awaited<ReturnType<typeof delMechTreesOfGone>>;

  /** each step that broke by a flaw of ours, with its error whole */
  broke: { step: string; error: Error }[];
}

/**
 * .what = have a worktree's mechs be as its roles declare them: its budgets, its units, its keepers' boxes; and
 *   take away what one that is gone left on this box
 * .why = one step of init has it all, so whatever was edited, one command makes it so
 *
 * .note = never a throw: no fault of a role may stop an init (`[i020]`). each step is on its own, so a flaw in
 *   one leaves the others done, and its error is in `broke`, whole, for the init to print
 * .note = amid a rebase, a role that isn't here may be back a commit later. so no keeper is taken down for one
 */
export const syncRoleMechs = async (
  input: { kinds: MechKindsAsked },
  context: ContextCli & { path: string; getNow: () => IsoTimeStamp },
): Promise<RoleMechsSynced> => {
  const { kinds } = input;
  const { gitroot } = context;
  const path = asPathWithoutMechRefuse(context);

  // .note = deliberate mutation: each step writes what came of it, so one that breaks costs no other its word
  const synced: RoleMechsSynced = {
    kinds,
    git: null,
    faults: [],
    choices: null,
    walled: [],
    units: null,
    boxes: { changed: [], faults: [] },
    boxesOfGone: { gone: [], left: [], spared: [] },
    lifted: [],
    unitsOfGone: { gone: [], lack: null },
    treesOfGone: { gone: [], left: [], unread: null },
    broke: [],
  };
  const run = async (step: string, logic: () => unknown): Promise<void> => {
    try {
      await logic();
    } catch (error) {
      synced.broke.push({
        step,
        error: error instanceof Error ? error : new Error(String(error)),
      });
    }
  };

  // what each budget is by now, first: all else goes by that file
  await run('the look at git', () => {
    synced.git = getOneGitOperationMidway({ repoRoot: gitroot });
  });
  await run('the budgets', async () => {
    const { faults, mechs } = await setMechBudgetsFile({}, context);
    synced.faults = faults;
    synced.choices = asMechChoicesOfRepo({ mechs });
  });

  // what died here is settled, as any gate would have it
  const places = genMechTreePlaces({ gitroot });
  const { tree: treeOfPlaces, runtime } = places;
  const tree = runtime === null ? null : { ...treeOfPlaces, dir: runtime };
  const keeper = tree && genContextMechKeeper({ gitroot });
  await run('what died', () => {
    if (tree) setMechInvocationsLostReaped({}, { tree });
  });

  // what hangs has the wall its skill has by now, found by its unit as that is still named
  await run('the invocations with no wall', async () => {
    synced.walled = await setMechInvocationsWalled(
      { now: context.getNow() },
      { cli: context, places },
    );
  });
  await run('the keepers', async () => {
    if (!keeper || getAllMechSlicesCompiled({ gitroot }).boxes.length === 0)
      return;
    synced.boxes = await setMechKeeperBoxesOfReach({
      reach: { skill: null, trigg: null, clone: null, tree: keeper.tree.tree },
      act: 'set',
      now: context.getNow(),
    });
  });

  // the units, by what is left out from here on
  await run('the crons and socks', async () => {
    daoMechKindsLeftOut.set({ tree: gitroot, kinds: kinds.leftOut });
    synced.units = await syncMechUnits(
      { by: 'init', named: kinds.named },
      context,
    );
  });

  // then what a clone, a keeper, or a worktree that is gone left here
  await run('the quarantines of clones that are gone', async () => {
    if (!tree) return;
    const { lifted } = await delMechQuarantineOrdersOfGone(
      {
        clones: await getAllMechQuarantinedClonesGone(
          {},
          { cli: context, tree },
        ),
        now: context.getNow(),
      },
      { tree },
    );
    synced.lifted = lifted;
  });
  await run('the keepers that are gone', async () => {
    if (!keeper) return;
    synced.boxesOfGone = await delMechKeeperBoxesOfGone(
      { among: synced.git ? 'trees' : 'trees-and-roles' },
      { ...keeper, engines: MECH_KEEPER_ENGINES },
    );
  });
  await run('the units of worktrees that are gone', async () => {
    synced.unitsOfGone = await delMechUnitsOfGone({}, { path });
  });
  await run('the worktrees that are gone', async () => {
    synced.treesOfGone = await delMechTreesOfGone({}, { path });
  });
  return synced;
};
