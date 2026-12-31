import { Role } from '@src/domain.objects/Role';
import { RoleRegistry } from '@src/domain.objects/RoleRegistry';

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/**
 * .what = a role of a package at a dir, with each file named written below the role's own; one under
 *   `skills/` can run
 */
export const genSampleRoleOfPackage = (input: {
  dir: string;
  slug: string;
  files: Record<string, string>;
  role: Partial<Role>;
}): Role => {
  const dirRole = join(input.dir, 'roles', input.slug);
  mkdirSync(dirRole, { recursive: true });
  for (const [name, text] of Object.entries(input.files)) {
    const path = join(dirRole, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text, {
      mode: name.startsWith('skills/') ? 0o755 : 0o644,
    });
  }
  return new Role({
    slug: input.slug,
    name: input.slug,
    purpose: 'keep the reef',
    readme: { uri: join(dirRole, 'readme.md') },
    traits: [],
    briefs: { dirs: { uri: join(dirRole, 'briefs') } },
    skills: { dirs: { uri: join(dirRole, 'skills') } },
    ...('boot.yml' in input.files && {
      boot: { uri: join(dirRole, 'boot.yml') },
    }),
    ...input.role,
  });
};

/**
 * .what = a package named `surfschool` with those roles
 */
export const genSampleRegistryOfPackage = (input: {
  dir: string;
  roles: Role[];
}): RoleRegistry =>
  new RoleRegistry({
    slug: 'surfschool',
    readme: { uri: join(input.dir, 'readme.md') },
    roles: input.roles,
  });
