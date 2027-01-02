import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { genTempDir } from 'test-fns';

/**
 * .what = a role of a package under test: each file it ships, and what its build declares beyond them
 */
export interface TestRoleOfPackage {
  slug: string;

  /**
   * each file, by its path below the role's own dir; one under `skills/` can run
   */
  files: Record<string, string>;

  /**
   * what the build declares, as `mech` and `hooks`; plain json, so it can be written into an index.js
   */
  build: Record<string, unknown>;
}

/**
 * .what = a role package named `rhachet-roles-surfschool`, in a repo of its own, ready to introspect
 * .why = each fault an author can make is one changed value here, beside a package that is sound
 *
 * .note = a role names a `boot` in its build exactly where it has a `boot.yml`
 */
export const genTestRolePackage = (input: {
  slug: string;
  roles: TestRoleOfPackage[];
}): { path: string } => {
  const path = genTempDir({ slug: input.slug, git: true });
  writeFileSync(join(path, 'readme.md'), '# surfschool\n');
  writeFileSync(
    join(path, 'package.json'),
    JSON.stringify({
      name: 'rhachet-roles-surfschool',
      version: '1.0.0',
      main: 'index.js',
      files: ['index.js', 'roles'],
    }),
  );
  for (const role of input.roles)
    for (const [name, text] of Object.entries({
      'readme.md': `# ${role.slug}\n`,
      ...role.files,
    })) {
      const pathToFile = join(path, 'roles', role.slug, name);
      mkdirSync(dirname(pathToFile), { recursive: true });
      writeFileSync(pathToFile, text, {
        mode: name.startsWith('skills/') ? 0o755 : 0o644,
      });
    }
  const roles = input.roles.flatMap(({ slug, files, build }) => ({
    slug,
    hasBoot: 'boot.yml' in files,
    build,
  }));
  writeFileSync(
    join(path, 'index.js'),
    [
      "const at = (...parts) => ({ uri: require('path').join(__dirname, ...parts) });",
      `const roles = ${JSON.stringify(roles, null, 2)};`,
      'exports.getRoleRegistry = () => ({',
      "  slug: 'surfschool',",
      "  readme: at('readme.md'),",
      '  roles: roles.flatMap(({ slug, hasBoot, build }) => ({',
      '    slug,',
      '    name: slug,',
      "    purpose: 'keep the reef',",
      "    readme: at('roles', slug, 'readme.md'),",
      '    traits: [],',
      "    briefs: { dirs: at('roles', slug, 'briefs') },",
      "    skills: { dirs: at('roles', slug, 'skills') },",
      "    ...(hasBoot && { boot: at('roles', slug, 'boot.yml') }),",
      '    ...build,',
      '  })),',
      '});',
      '',
    ].join('\n'),
  );
  return { path };
};
