import { ConstraintError } from 'helpful-errors';

import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { detectPackageManager } from '@src/domain.operations/upgrade/detectPackageManager';
import { asErrorHeadlineLessGlyph } from '@src/infra/errors/asErrorHeadlineLessGlyph';
import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';

import { relative } from 'node:path';
import { isNativeError } from 'node:util/types';
import { asRoleRefsOfTokens } from './asRoleRefsOfTokens';
import { getOneActorExpandedOfRepo } from './getOneActorExpandedOfRepo';

/**
 * .what = the roles this worktree carries: each that has a dir here, or, with an `actors.yml`, those its
 *   `ambient:` actor declares; or the fault that hides them
 * .why = a cron and a sock are the tree's or a clone's by who carries their role (F270). a list that
 *   can't be read must never read as an empty one: an empty one is a word to take each unit away
 *
 * .note = a declared role counts with no dir here too: one that isn't linked costs its peers naught
 * .note = a role written with no repo is the one of that slug with a dir here; with none, or two, it
 *   has no address, and is left out
 */
export const getAllRolesOfTree = async (
  input: { refs: RoleLinkRef[] },
  context: ContextCli,
): Promise<
  | { roles: RoleLinkRef[]; fault: null }
  | {
      roles: null;
      fault: MechManifestFault;

      /** the package that it takes an actor from, where that one isn't installed */
      packageAbsent: string | null;
    }
> => {
  try {
    const expanded = await getOneActorExpandedOfRepo(
      { actor: { ambient: true } },
      context,
    );
    if (!expanded) return { roles: input.refs, fault: null };
    return {
      roles: asRoleRefsOfTokens({ tokens: expanded.roles, refs: input.refs }),
      fault: null,
    };
  } catch (error) {
    // each refusal of a manifest is a constraint, and any other fault with a code is of the disk.
    //   `isNativeError`, since a fault of `fs` may be of another realm, where `instanceof` is false of it
    const isKnown =
      error instanceof ConstraintError || asErrnoCode({ error }) !== null;
    if (!isKnown || !isNativeError(error)) throw error;
    return { roles: null, ...asFaultOfActorsRead({ error, context }) };
  }
};

/**
 * .what = a refusal met on the way to who carries each role → a fault of the file it is of, with its one cure
 *
 * .note = that is `.agent/actors.yml`, unless the refusal names another: a package's own manifest, as one
 * .note = no cure is `rhx init`, since an init would meet the same refusal
 */
const asFaultOfActorsRead = (input: {
  error: Error;
  context: ContextCli;
}): { fault: MechManifestFault; packageAbsent: string | null } => {
  const metadata =
    input.error instanceof ConstraintError ? input.error.metadata : undefined;
  const wordOf = (key: string): string | null => {
    const value: unknown = metadata?.[key];
    return typeof value === 'string' ? value : null;
  };

  // the file it names, as the disk or the manifest's reader has it
  const pathOfDisk: unknown = 'path' in input.error ? input.error.path : null;
  const path =
    wordOf('path') ?? (typeof pathOfDisk === 'string' ? pathOfDisk : null);
  const file = path
    ? relative(input.context.gitroot, path)
    : '.agent/actors.yml';

  // its first line, with no class, as each fault beside it has none; and the fault names the file already
  const headline = asErrorHeadlineLessGlyph({ error: input.error })
    .replace(/^\w*Error: /, '')
    .replace(/^actors\.yml (?=has|names|declares|actor)/, 'it ');
  const packageAbsent = headline.includes('is not installed')
    ? wordOf('package')
    : null;
  const cure = packageAbsent
    ? `run \`${detectPackageManager({ cwd: input.context.gitroot })} install\`, or add ${packageAbsent} to this repo`
    : (wordOf('hint') ?? 'mend it');

  // the yaml's own word on where it broke
  const excerpt: unknown = metadata?.excerpt;
  const [, line] = /at line (\d+)/.exec(String(excerpt ?? '')) ?? [];
  return {
    packageAbsent,
    fault: {
      answer: 'unread',
      file,
      line: line ? Number(line) : null,
      place: '',
      what: `${headline}. ${cure}`,
      binds:
        'who carries each role is not known, so no cron and no sock of this tree runs',
      // a file that sits in an installed package is its supplier's to mend, and this repo cannot edit it
      //   (`rule.forbid.consumers-who-suffer-for-supplier-sins`); the person is told, and the brain is not
      owner: file.split('/').includes('node_modules') ? 'package' : 'here',
    },
  };
};
