import type { RoleRegistry } from '@src/domain.objects/RoleRegistry';
import type { RoleSkillFound } from '@src/domain.objects/RoleSkill';
import { getAllFilesFromDir } from '@src/infra/filesystem/getAllFilesFromDir';

import { basename } from 'node:path';

/**
 * .what = each skill file of a package's roles, by the name that `rhx` would find it by once it is linked
 * .why = a build has no `.agent/` dir of its own roles, so its skills are read from where the build says
 *   they are
 */
export const getAllSkillsOfRegistry = (input: {
  registry: RoleRegistry;
}): RoleSkillFound[] =>
  input.registry.roles.flatMap((role) =>
    [role.skills.dirs].flat().flatMap((dir) =>
      Array.from(getAllFilesFromDir({ dir: dir.uri }).sort(), (path) => ({
        repo: input.registry.slug,
        role: role.slug,
        slug: basename(path, '.sh'),
        path,
      })),
    ),
  );
