import { MalfunctionError } from 'helpful-errors';

import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { discoverSkillExecutables } from '@src/domain.operations/invoke/discoverSkillExecutables';
import type { MechAddressed } from '@src/domain.operations/mech/address/asMechOfAddress';
import { asRoleResourceKind } from '@src/domain.operations/mods/asRoleResourceKind';
import { getOneRolePackageVersion } from '@src/domain.operations/mods/getOneRolePackageVersion';
import { asRepoSlugKind } from '@src/domain.operations/role/asRepoSlugKind';
import { asPathRelPosix } from '@src/infra/filesystem/asPathRelPosix';

import { existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = each file of the mod that mends one mech of a package, here
 */
export interface MechMod {
  ref: RoleLinkRef;

  /** the file that runs in place of the published one, each a path in this repo */
  shadow: { path: string; copyOf: string };

  /** what names the role it is over, and the one line that has to be in it; null where it is there */
  boot: { path: string; line: string } | null;
}

/**
 * .what = a mech of a package → the mod that mends it; null where no mod can
 * .why = a package's file is made anew at each install, so its mend is a mod. whoever is denied each call can't
 *   look up how one is written, so the denial names each file of it
 *
 * .note = a mod has briefs and skills alone, so a plain command outside those has none
 * .note = null too where its file can't be found: an install mends that
 */
export const getOneModOfMech = (
  input: { mech: MechAddressed },
  context: { gitroot: string },
): MechMod | null => {
  const { mech } = input;
  const { gitroot } = context;
  if (asRepoSlugKind({ slug: mech.repo }) !== 'package') return null;
  const role = `.agent/repo=${mech.repo}/role=${mech.role}`;
  const file = getOneFileOfMechOrNull(
    { mech, dir: join(gitroot, role) },
    context,
  );
  if (!file || !asRoleResourceKind({ path: file })) return null;
  const mod = `.agent/repo=.mods/role=${mech.role}`;
  const boot = `${mod}/boot.yml`;
  const version = getOneVersionOrNull({ repo: mech.repo }, context);
  return {
    ref: { repo: mech.repo, role: mech.role },
    shadow: { path: `${mod}/${file}`, copyOf: `${role}/${file}` },
    boot: existsSync(join(gitroot, boot))
      ? null
      : {
          path: boot,
          line: `of: ${mech.repo}/${mech.role}${version === null ? '' : `@${version}`}`,
        },
  };
};

/** where its file is below its role's dir */
const getOneFileOfMechOrNull = (
  input: { mech: MechAddressed; dir: string },
  context: { gitroot: string },
): string | null => {
  const { mech, dir } = input;
  if (mech.kind === 'shell') return 'file' in mech ? mech.file : null;
  const [found] = discoverSkillExecutables({
    slugRepo: mech.repo,
    slugRole: mech.role,
    slugSkill: mech.skill,
    repoPath: context.gitroot,
  });
  return found ? asPathRelPosix({ from: dir, to: found.path }) : null;
};

/** a mod may name no version, so one that can't be read costs the denial no more than that */
const getOneVersionOrNull = (
  input: { repo: string },
  context: { gitroot: string },
): string | null => {
  try {
    return getOneRolePackageVersion({ cwd: context.gitroot, repo: input.repo });
  } catch (error) {
    if (!(error instanceof MalfunctionError)) throw error;
    return null;
  }
};
