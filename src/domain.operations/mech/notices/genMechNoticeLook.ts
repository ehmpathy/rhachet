import type { IsoTimeStamp } from 'iso-time';

import {
  daoMechNotice,
  type MechNoticeFound as MechMarkFound,
} from '@src/access/daos/daoMechNotice';
import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { MechNoticeMoment } from '@src/domain.objects/mech/MechNoticeFact';
import type { MechTriggsView } from '@src/domain.objects/mech/MechTriggsView';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import {
  getAllMechsOfRepo,
  type MechsOfRepo,
} from '@src/domain.operations/mech/budget/getAllMechsOfRepo';
import type { MechInvocationOfFile } from '@src/domain.operations/mech/invocation/asMechInvocationOfFile';
import type { genMechTreePlaces } from '@src/domain.operations/mech/invocation/genMechTreePlaces';
import { getAllMechInvocationsAlive } from '@src/domain.operations/mech/invocation/getAllMechInvocationsAlive';
import { getAllMechInvocationsAliveSince } from '@src/domain.operations/mech/invocation/getAllMechInvocationsAliveSince';
import {
  getAllMechQuarantinesSeen,
  type MechQuarantineSeen,
} from '@src/domain.operations/mech/quarantine/getAllMechQuarantinesSeen';
import { setMechQuarantineOrdersUnwritten } from '@src/domain.operations/mech/quarantine/setMechQuarantineOrdersUnwritten';
import { getOneMechTriggsView } from '@src/domain.operations/mech/triggs/getOneMechTriggsView';
import {
  getAllMechUnitsInstalled,
  type MechUnitInstalled,
} from '@src/domain.operations/mech/triggs/units/getAllMechUnitsInstalled';

/**
 * .what = an invocation that isn't over: all that its file tells, and since when it runs
 */
export type MechInvocationAliveSeen = MechInvocationOfFile & {
  /** null on a box that can't say how long ago it booted */
  since: IsoTimeStamp | null;
};

/**
 * .what = one look at a worktree, for every kind of notice
 * .why = two kinds that each looked for themselves could tell of one fact in two ways, and would read it twice
 */
export interface MechNoticeLook {
  now: IsoTimeStamp;
  moment: MechNoticeMoment;

  /** who is told, by its whole serial; null for a brain that was started with none */
  clone: string | null;

  /** the roles of whoever is told; null where no one can say, and then all is told */
  roles: RoleLinkRef[] | null;

  /** the manifest of hooks that this clone's dispatcher was given; null where none was */
  manifest: string | null;

  /** the `PATH` of this clone, with no stand-in of ours in front */
  path: string;
  platform: NodeJS.Platform;
  cli: ContextCli;
  places: ReturnType<typeof genMechTreePlaces>;
  mechs: MechsOfRepo;
  view: MechTriggsView;
  units: MechUnitInstalled[];
  alive: MechInvocationAliveSeen[];
  quarantines: MechQuarantineSeen[];
  marks: MechMarkFound[];
}

/**
 * .what = that look, taken now
 * .why = it reads the sources themselves, so a fix clears its fault at the very next stop, with no init and no
 *   invocation in between (`[i020]`)
 *
 * .note = a quarantine that waits in ram for its disk is tried first, at each start and each stop
 */
export const genMechNoticeLook = async (
  input: Pick<MechNoticeLook, 'now' | 'moment' | 'clone'>,
  context: Pick<
    MechNoticeLook,
    'cli' | 'places' | 'path' | 'platform' | 'manifest'
  >,
): Promise<MechNoticeLook> => {
  const { now, clone } = input;
  const { cli, places } = context;
  const { tree, runtime } = places;
  const treeDir = runtime === null ? null : { ...tree, dir: runtime };
  if (treeDir) await setMechQuarantineOrdersUnwritten({}, { tree: treeDir });
  const mechs = await getAllMechsOfRepo({}, cli);
  const view = await getOneMechTriggsView({ mechs }, cli);
  const sinces = getAllMechInvocationsAliveSince({ now }, places);
  return {
    ...input,
    ...context,
    ...{ mechs, view },
    roles: view.clones.find((one) => one.serial === clone)?.roles ?? view.tree,
    units: getAllMechUnitsInstalled(tree),
    alive: getAllMechInvocationsAlive(places).flatMap((one) => [
      {
        ...one,
        since: sinces.find(({ slug }) => slug === one.slug)?.since ?? null,
      },
    ]),
    quarantines: treeDir
      ? getAllMechQuarantinesSeen(
          {
            pick: { skill: null, trigg: null, clone: null },
            scope: 'tree',
            now,
          },
          { tree: treeDir },
        )
      : [],
    marks: daoMechNotice.get.all({ place: { tree: tree.tree, runtime } }),
  };
};
