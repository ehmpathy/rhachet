import { ConstraintError } from 'helpful-errors';

import type { Role } from '@src/domain.objects/Role';
import type { RoleRegistry } from '@src/domain.objects/RoleRegistry';
import type { RoleReleaseFault } from '@src/domain.objects/RoleReleaseFault';
import { getOneDeclaredBudgetForSpec } from '@src/domain.operations/boot/getOneDeclaredBudgetForSpec';
import { hasAughtToBoot } from '@src/domain.operations/boot/hasAughtToBoot';
import { asErrorHeadlineLessGlyph } from '@src/infra/errors/asErrorHeadlineLessGlyph';

import { existsSync } from 'node:fs';

// a whole boot.yml in two lines; a budget alone is refused, since it has no payload to cap
const SAMPLE =
  "`budget: { tokens: 5000 }` and `briefs: { say: ['**/*.md'] }`, a line each";

/**
 * .what = each role whose boot has no cap: no `boot.yml`, or one with no `budget.tokens`
 * .why = the check of a boot's weight skips both, so a role could ship a boot that no one ever weighed
 *
 * .note = a role with neither a brief nor a skill has naught to boot, and needs no `boot.yml`
 */
export const findRolesWithBootFaults = (input: {
  registry: RoleRegistry;
}): RoleReleaseFault[] =>
  input.registry.roles.flatMap((role) => {
    const what = getOneLackOfBoot({ role });
    return what ? [{ role: role.slug, place: 'boot.yml', what }] : [];
  });

/**
 * .what = what a role's boot lacks, or null where it lacks naught
 */
const getOneLackOfBoot = (input: { role: Role }): string | null => {
  const { role } = input;
  const isThere = !!role.boot && existsSync(role.boot.uri);
  if (!role.boot || !isThere) {
    const dirsOfBriefs = [role.briefs.dirs].flat().flatMap(({ uri }) => uri);
    const dirsOfSkills = [role.skills.dirs].flat().flatMap(({ uri }) => uri);
    if (!hasAughtToBoot({ dirsOfBriefs, dirsOfSkills })) return null;
    return role.boot
      ? `the build names one, and no such file is there. write it, as ${SAMPLE}`
      : `the role has none. write one beside its readme, as ${SAMPLE}, and name it in the build, by \`boot: { uri }\``;
  }

  // one that can't be read is named beside each other fault, never thrown ahead of them
  try {
    return getOneDeclaredBudgetForSpec({ pathToSpec: role.boot.uri })
      ? null
      : `it has no token budget. a whole one is ${SAMPLE}. write what the role is worth`;
  } catch (error) {
    if (!(error instanceof ConstraintError)) throw error;
    return `it can't be read, since ${asErrorHeadlineLessGlyph({ error })}`;
  }
};
