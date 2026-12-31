import { ConstraintError } from 'helpful-errors';

import type { Role } from '@src/domain.objects/Role';
import type { RoleRegistry } from '@src/domain.objects/RoleRegistry';
import type { RoleReleaseFault } from '@src/domain.objects/RoleReleaseFault';
import { getOneDeclaredBudgetForSpec } from '@src/domain.operations/boot/getOneDeclaredBudgetForSpec';
import { getAllFilesFromDir } from '@src/infra/filesystem/getAllFilesFromDir';
import { isFileExecutable } from '@src/infra/filesystem/isFileExecutable';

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
    if (!hasAughtToBoot({ role })) return null;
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
    const [headline = ''] = error.message.split('\n');
    return `it can't be read, since ${headline.replace(/^\S+ \w*Error: /, '')}`;
  }
};

/**
 * .what = whether a role has a brief, or a skill that can run
 */
const hasAughtToBoot = (input: { role: Role }): boolean => {
  const { briefs, skills } = input.role;
  const filesOf = (dirs: Role['briefs']['dirs']): string[] =>
    [dirs].flat().flatMap((dir) => getAllFilesFromDir({ dir: dir.uri }));
  return (
    filesOf(briefs.dirs).length > 0 ||
    filesOf(skills.dirs).some((path) => isFileExecutable({ path }))
  );
};
