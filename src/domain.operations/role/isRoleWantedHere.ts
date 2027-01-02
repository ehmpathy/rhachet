import { MalfunctionError } from 'helpful-errors';
import { parse as parseYaml } from 'yaml';

import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asRoleDir } from './asRoleDir';
import { getOneRolePackage } from './getOneRolePackage';

/**
 * .what = whether this repo still asks for a package's role, by files alone
 * .why = a package that was taken out leaves its role's dir, with links that lead nowhere, so
 *   the dir alone can't say whether the role is gone or its package is only broken for now
 *
 * | its package                                              | the role is                       |
 * |----------------------------------------------------------|-----------------------------------|
 * | is installed, and its `rhachet.repo.yml` names the role  | wanted                            |
 * | is installed, and that file doesn't name the role        | gone: a new version dropped it    |
 * | isn't installed, and `package.json` names it             | wanted: an install was cut short  |
 * | isn't installed, and `package.json` doesn't name it      | gone: someone took it out         |
 * | one of those two files won't parse, or isn't there       | wanted: no one can tell           |
 *
 * .note = a role with no dir here is gone: `--roles -<role>` took it out
 * .note = never asked of a `repo=.this` role: it has no package to ask about
 */
export const isRoleWantedHere = (input: {
  ref: RoleLinkRef;
  gitroot: string;
}): boolean => {
  const rolePackage = getOneRolePackage(input);
  if (!rolePackage)
    throw new MalfunctionError('only the role of a package can be asked for', {
      ref: input.ref,
      hint: 'a role of repo=.this has no package; leave it out before you ask',
    });

  // no dir → taken out by hand
  if (!existsSync(asRoleDir({ cwd: input.gitroot, ref: input.ref })))
    return false;

  // installed → its own manifest says
  if (rolePackage.root) {
    const slugs = getAllRoleSlugsOfManifestOrNull({
      path: join(rolePackage.root, 'rhachet.repo.yml'),
    });
    return slugs === null || slugs.includes(input.ref.role);
  }

  // not installed → this repo's package.json says
  const names = getAllPackageNamesOrNull({
    path: join(input.gitroot, 'package.json'),
  });
  return names === null || names.includes(rolePackage.name);
};

/**
 * .what = a file's text, parsed, or null where it isn't there or won't parse
 * .why = either way no one can tell what it asks for
 * .note = any other fault of the read, such as a permission, surfaces
 */
const getOneFileParsedOrNull = (input: {
  path: string;
  parse: (text: string) => unknown;
}): unknown => {
  const text = ((): string | null => {
    try {
      return readFileSync(input.path, 'utf8');
    } catch (error) {
      if (asErrnoCode({ error }) === 'ENOENT') return null;
      throw error;
    }
  })();
  if (text === null) return null;
  try {
    return input.parse(text);
  } catch (error) {
    // both parsers throw an Error of their own for bad text, and for that alone
    if (!(error instanceof Error)) throw error;
    return null;
  }
};

/**
 * .what = the slugs of the roles a package's manifest names, or null where it can't say
 * .note = only the slugs are read, so a manifest of another version's shape still answers
 */
const getAllRoleSlugsOfManifestOrNull = (input: {
  path: string;
}): string[] | null => {
  const parsed = getOneFileParsedOrNull({ path: input.path, parse: parseYaml });
  if (typeof parsed !== 'object' || parsed === null) return null;
  if (!('roles' in parsed) || !Array.isArray(parsed.roles)) return null;
  return parsed.roles.flatMap((role: unknown) =>
    typeof role === 'object' &&
    role !== null &&
    'slug' in role &&
    typeof role.slug === 'string'
      ? [role.slug]
      : [],
  );
};

/**
 * .what = the names of every package a package.json asks for, or null where it can't say
 */
const getAllPackageNamesOrNull = (input: { path: string }): string[] | null => {
  const parsed = getOneFileParsedOrNull({
    path: input.path,
    parse: JSON.parse,
  });
  if (typeof parsed !== 'object' || parsed === null) return null;
  const kinds = [
    'dependencies',
    'devDependencies',
    'optionalDependencies',
    'peerDependencies',
  ];
  return Object.entries(parsed).flatMap(([key, value]) =>
    kinds.includes(key) && typeof value === 'object' && value !== null
      ? Object.keys(value)
      : [],
  );
};
