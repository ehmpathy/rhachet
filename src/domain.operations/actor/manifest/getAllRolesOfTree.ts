import { ConstraintError } from 'helpful-errors';

import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { asRoleFocusParts } from '@src/domain.operations/roles/focus/asRoleFocusParts';
import { parseRoleSpecifier } from '@src/domain.operations/roles/parseRoleSpecifier';
import { detectPackageManager } from '@src/domain.operations/upgrade/detectPackageManager';
import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';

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
      roles: expanded.roles.flatMap((token): RoleLinkRef[] => {
        const { repo, role } = parseRoleSpecifier({
          specifier: asRoleFocusParts({ token }).role,
        });
        if (repo !== null) return [{ repo, role }];
        const [found, ...others] = input.refs.filter(
          (ref) => ref.role === role,
        );
        return found && others.length === 0 ? [found] : [];
      }),
      fault: null,
    };
  } catch (error) {
    // each refusal of that file is a constraint, and any other fault with a code is of the disk
    const isKnown =
      error instanceof ConstraintError || asErrnoCode({ error }) !== null;
    if (!isKnown || !(error instanceof Error)) throw error;
    return { roles: null, ...asFaultOfActorsFile({ error, context }) };
  }
};

/**
 * .what = a refusal of `.agent/actors.yml` → a fault, with its one cure
 *
 * .note = no cure is `rhx init`, since an init would meet the same refusal
 */
const asFaultOfActorsFile = (input: {
  error: Error;
  context: ContextCli;
}): { fault: MechManifestFault; packageAbsent: string | null } => {
  const metadata =
    input.error instanceof ConstraintError ? input.error.metadata : undefined;
  const wordOf = (key: string): string | null => {
    const value: unknown = metadata?.[key];
    return typeof value === 'string' ? value : null;
  };

  // its first line, less the class in front; the fault names the file already
  const headline = (input.error.message.split('\n')[0] ?? '')
    .replace(/^\S+ \w*Error: /, '')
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
      file: '.agent/actors.yml',
      line: line ? Number(line) : null,
      place: '',
      what: `${headline}. ${cure}`,
      binds:
        'who carries each role is not known, so no cron and no sock of this tree runs',
      owner: 'here',
    },
  };
};
