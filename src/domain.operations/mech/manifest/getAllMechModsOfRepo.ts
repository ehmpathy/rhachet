import { ConstraintError } from 'helpful-errors';
import { parse as parseYaml } from 'yaml';

import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { asRoleModTargetFromOf } from '@src/domain.operations/mods/asRoleModTargetFromOf';
import { asRepoSlugKind } from '@src/domain.operations/role/asRepoSlugKind';
import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';

import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = a mod's `mech.yml`, and the one role it is over
 */
export interface MechMod {
  ref: RoleLinkRef;
  file: string;
}

type MechModRead =
  | { mod: MechMod; fault: null }
  | { mod: null; fault: MechManifestFault };

/**
 * .what = each `mech.yml` under `.agent/repo=.mods/`, with the role it is over, and a fault for each
 *   that is over none that can be told
 * .why = a mod dir says a role's slug, and two repos may each ship one of that slug. a budget over the
 *   wrong one would limit what no one meant to
 *
 * .note = `of:` in the `boot.yml` beside it says which. with none, or one that can't be read, it is the
 *   one linked role of that slug, so a mod of budgets alone needs no `boot.yml` (F148)
 */
export const getAllMechModsOfRepo = (input: {
  gitroot: string;
  refs: RoleLinkRef[];
}): { mods: MechMod[]; faults: MechManifestFault[] } => {
  const reads = getAllModSlugs(input).flatMap((slug): MechModRead[] => {
    const file = join('.agent', 'repo=.mods', `role=${slug}`, 'mech.yml');
    if (!existsSync(join(input.gitroot, file))) return [];
    const refs = input.refs.filter(
      (ref) =>
        ref.role === slug && asRepoSlugKind({ slug: ref.repo }) === 'package',
    );
    const repo = getOneRepoNamedByMod({ ...input, slug });
    const [ref, ...others] = refs.filter(
      (one) => repo === null || one.repo === repo,
    );
    if (ref && others.length === 0)
      return [{ mod: { ref, file }, fault: null }];
    return [
      { mod: null, fault: asFaultOfUnplaced({ file, slug, repo, refs }) },
    ];
  });
  return {
    mods: reads.flatMap((one) => (one.mod ? [one.mod] : [])),
    faults: reads.flatMap((one) => (one.fault ? [one.fault] : [])),
  };
};

/**
 * .what = the role slugs of the mod dirs, sorted; none where the mods dir can't be read, which the
 *   mods' own reader names
 */
const getAllModSlugs = (input: { gitroot: string }): string[] => {
  try {
    return readdirSync(join(input.gitroot, '.agent', 'repo=.mods'))
      .flatMap((name) =>
        name.startsWith('role=') ? [name.slice('role='.length)] : [],
      )
      .sort();
  } catch (error) {
    if (asErrnoCode({ error }) === null) throw error;
    return [];
  }
};

/**
 * .what = the repo that a mod's own `boot.yml` names in `of:`; null where it names none
 *
 * .note = one that won't parse is named by the mods' own reader, and names no repo here
 */
const getOneRepoNamedByMod = (input: {
  gitroot: string;
  slug: string;
}): string | null => {
  const path = join(
    input.gitroot,
    '.agent',
    'repo=.mods',
    `role=${input.slug}`,
    'boot.yml',
  );
  try {
    const raw: unknown = parseYaml(getFileContentOrNull({ path }) ?? '');
    if (typeof raw !== 'object' || raw === null || !('of' in raw)) return null;
    return asRoleModTargetFromOf({
      of: raw.of,
      roleDir: input.slug,
      reposLinked: [],
    }).repo;
  } catch (error) {
    // bad yaml, a refused `of:`, or a file no one may read
    const isKnown =
      error instanceof ConstraintError ||
      asErrnoCode({ error }) !== null ||
      (error instanceof Error && error.name.startsWith('YAML'));
    if (!isKnown) throw error;
    return null;
  }
};

const asFaultOfUnplaced = (input: {
  file: string;
  slug: string;
  repo: string | null;
  refs: RoleLinkRef[];
}): MechManifestFault => {
  const { slug, repo, refs } = input;
  const choices = Array.from(refs, (ref) => `\`of: ${ref.repo}/${slug}\``);
  const what = ((): string => {
    if (choices.length > 1 && !repo)
      return `${choices.length} linked roles are called '${slug}', so it is over none. say which in a \`boot.yml\` beside it, as ${choices.join(' or ')}`;
    if (repo)
      return `it is over '${repo}/${slug}', and no such role is linked. ${choices.length ? `write ${choices.join(' or ')} in the \`boot.yml\` beside it` : `link it, by \`rhx init --roles ${repo}/${slug}\`, or take the mod out`}`;
    return `no package's role called '${slug}' is linked. link one, by \`rhx init --roles <repo>/${slug}\`, or take the mod out. a role of this repo has its own \`mech.yml\``;
  })();
  return {
    answer: 'unread',
    file: input.file,
    line: null,
    place: '',
    what,
    binds: 'each role as its package has it',
    owner: 'here',
  };
};
