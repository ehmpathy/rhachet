import type { ContextCli } from '@src/domain.objects/ContextCli';
import { getAllRolesOfTree } from '@src/domain.operations/actor/manifest/getAllRolesOfTree';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { asRepoSlugKind } from '@src/domain.operations/role/asRepoSlugKind';
import { getOneRolePackage } from '@src/domain.operations/role/getOneRolePackage';
import { detectPackageManager } from '@src/domain.operations/upgrade/detectPackageManager';

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { getAllMechQuarantineOrdersInReach } from './getAllMechQuarantineOrdersInReach';
import { getOneModOfMech, type MechMod } from './getOneModOfMech';

/**
 * .what = a guard that failed, so that its denial is ours and none of its own
 *
 * .note = `quarantined`: a marker turned it away. `broke`: any other way it could not judge, a crash, a
 *   budget, its time, no skill by its name
 */
export interface MechGuardFailed {
  /** its address */
  skill: string;
  trigg: string;
  why: 'broke' | 'quarantined';
}

/**
 * .what = one kind of call that still passes a guard that failed
 */
export type MechCure =
  /** to look at a quarantine, to lift one, to snooze one, to see what a skill costs */
  | { kind: 'verb' }
  /** `.agent/actors.yml` can't be read or expanded, so an init would be refused */
  | { kind: 'actors-file' }
  /** what puts a package back that is not installed */
  | { kind: 'install'; command: string }
  /** the files of a mod that mends a package's guard, each one a write that is open below */
  | { kind: 'mod'; mod: MechMod }
  | { kind: 'init' }
  /** a read of one file in one of these, each a path in this repo */
  | { kind: 'read'; below: string[] }
  | { kind: 'write'; below: string[] };

/**
 * .what = each kind of call that mends a guard that failed, or lifts it
 * .why = a guard over every tool that breaks would deny the very edit that mends it (F198). so what mends it
 *   passes, and no more than that: while it is broken, no other file is open for it
 *
 * .note = one quarantined by hand opens the verbs alone (F213): naught in it is broken, and to lift it is a
 *   choice, on record. so too one whose marker can't be read
 * .note = a cure of any one that failed is enough, or two broken at once would each deny the other's
 */
export const getAllMechCures = async (
  input: { guards: MechGuardFailed[]; clone: string | null },
  context: { cli: ContextCli; runtime: string | null },
): Promise<MechCure[]> => {
  const { gitroot } = context.cli;
  const mechs = input.guards.flatMap((guard) => {
    if (
      guard.why === 'quarantined' &&
      !isByStrikes({ ...input, guard }, context)
    )
      return [];
    const mech = asMechOfAddress({ address: guard.skill });
    return mech ? [mech] : [];
  });
  if (mechs.length === 0) return [{ kind: 'verb' }];
  const roles = mechs.flatMap(({ repo, role }) => [{ repo, role }]);

  // what an init can't do is first, since it would be refused, or link naught
  const actors = await getAllRolesOfTree({ refs: [] }, context.cli);
  const isPackageAbsent =
    (actors.fault !== null && actors.packageAbsent !== null) ||
    roles.some((ref) => getOneRolePackage({ ref, gitroot })?.root === null);
  const own = roles.flatMap(({ repo, role }) =>
    asRepoSlugKind({ slug: repo }) === 'native'
      ? [`.agent/repo=${repo}/role=${role}`]
      : [],
  );
  const mods = roles.flatMap(({ role }) => [`.agent/repo=.mods/role=${role}`]);
  const published = roles.flatMap(({ repo, role }) =>
    asRepoSlugKind({ slug: repo }) === 'package' &&
    existsSync(join(gitroot, `.agent/repo=${repo}/role=${role}`))
      ? [`.agent/repo=${repo}/role=${role}`]
      : [],
  );
  const write = [...new Set([...own, ...mods, '.agent/budget.mech.yml'])];
  return [
    { kind: 'verb' },
    ...(actors.fault ? [{ kind: 'actors-file' } as const] : []),
    ...(isPackageAbsent
      ? [
          {
            kind: 'install',
            command: `${detectPackageManager({ cwd: gitroot })} install`,
          } as const,
        ]
      : []),
    ...mechs.flatMap((mech) => {
      const mod = getOneModOfMech({ mech }, { gitroot });
      return mod ? [{ kind: 'mod', mod } as const] : [];
    }),
    { kind: 'init' },
    { kind: 'read', below: [...new Set([...published, ...write])] },
    { kind: 'write', below: write },
  ];
};

/** by strikes at the least: one by hand beside it changes naught of what is broken */
const isByStrikes = (
  input: { guard: MechGuardFailed; clone: string | null },
  context: { cli: ContextCli; runtime: string | null },
): boolean =>
  getAllMechQuarantineOrdersInReach(
    {
      skill: input.guard.skill,
      trigg: input.guard.trigg,
      clone: input.clone,
    },
    { tree: context.cli.gitroot, runtime: context.runtime },
  ).some(
    (marker) => marker.order !== null && 'strikes' in marker.order.grounds,
  );
