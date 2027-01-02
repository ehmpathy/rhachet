import { ConstraintError } from 'helpful-errors';
import { now as getNow, type IsoTimeStamp } from 'iso-time';

import { ContextCli } from '@src/domain.objects/ContextCli';
import type { MechInvoker } from '@src/domain.objects/mech/MechInvocationRecord';
import type { MechScope } from '@src/domain.objects/mech/MechScope';
import { getOneActorOfClone } from '@src/domain.operations/mech/invocation/getOneActorOfClone';
import { asMechTreeHash } from '@src/domain.operations/mech/tree/asMechTreeHash';
import { getFileStatOrNull } from '@src/infra/filesystem/getFileStatOrNull';
import { getGitRepoRootOrNull } from '@src/infra/git/getGitRepoRootOrNull';
import { CLONE_ENV_KEYS } from '@src/utils/cloneEnvKeys';

import { realpathSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';

/**
 * .what = where a mech verb is asked, of how much, by whom, and when
 */
export interface ContextMechVerb {
  cli: ContextCli;
  scope: MechScope;

  /** `none` outside every repo, where only the whole box can be asked of */
  repo: 'here' | 'none';

  /** the worktree someone stands in, whichever scope they ask of */
  tree: { tree: string; tree8: string };
  by: MechInvoker;
  now: IsoTimeStamp;
}

/**
 * .what = `--scope`, and where someone stands, read once for each verb of `roles mech`
 * .why = one flag has one sense on every verb, and who asks is found in one place
 *
 * .note = outside a repo there is no worktree to read, so the box has to be asked for by name: a report
 *   of none would look like a quiet one
 */
export const genContextMechVerb = async (input: {
  scopeRaw: string | undefined;

  /** `--for-tree`: the worktree that is asked of; none → the one someone stands in */
  treeRaw?: string;
  cwd: string;
  env: NodeJS.ProcessEnv;
}): Promise<ContextMechVerb> => {
  const { scopeRaw, treeRaw, env } = input;
  const cwd = asTreeOfFlag({ raw: treeRaw, cwd: input.cwd });
  if (scopeRaw !== undefined && scopeRaw !== 'tree' && scopeRaw !== 'grove')
    throw new ConstraintError(`unknown --scope "${scopeRaw}"`, {
      scope: scopeRaw,
      hint: 'use --scope tree, this worktree and the default, or --scope grove, every one on this box',
    });
  const root = await getGitRepoRootOrNull({ from: cwd });
  if (root === null && scopeRaw !== 'grove')
    throw new ConstraintError('there is no repo here, so no worktree to read', {
      cwd,
      hint: 'run it in one. where a verb takes --scope, --scope grove reads every worktree on this box',
    });
  const gitroot = realpathSync(root ?? cwd);
  const clone = env[CLONE_ENV_KEYS.serial] || null;
  const tree = { tree: gitroot, tree8: asMechTreeHash({ path: gitroot }) };

  // whoever asks is of the worktree they stand in, whichever one they ask of
  const rootOfAsker =
    treeRaw === undefined
      ? gitroot
      : ((await getGitRepoRootOrNull({ from: input.cwd })) ?? gitroot);
  return {
    cli: new ContextCli({ cwd, gitroot }),
    scope: scopeRaw === 'grove' ? { kind: 'grove' } : { kind: 'tree', ...tree },
    repo: root === null ? 'none' : 'here',
    tree,
    by: { actor: getOneActorOfClone({ clone, tree: rootOfAsker }), clone },
    now: getNow(),
  };
};

/** a dir that isn't there would read as no repo, and the hint for that names no flag */
const asTreeOfFlag = (input: {
  raw: string | undefined;
  cwd: string;
}): string => {
  const { raw, cwd } = input;
  if (raw === undefined) return cwd;
  const path = isAbsolute(raw) ? raw : join(cwd, raw);
  if (getFileStatOrNull({ path })?.isDirectory()) return path;
  throw new ConstraintError(`no worktree is at "${raw}"`, {
    flag: '--for-tree',
    value: raw,
    hint: 'name the dir of a worktree on this box, or leave --for-tree out for this one',
  });
};
