import { ConstraintError } from 'helpful-errors';
import { now as getNow, type IsoTimeStamp } from 'iso-time';

import { ContextCli } from '@src/domain.objects/ContextCli';
import type { MechInvoker } from '@src/domain.objects/mech/MechInvocationRecord';
import type { MechScope } from '@src/domain.objects/mech/MechScope';
import { asMechTreeHash } from '@src/domain.operations/mech/budget/asMechTreeHash';
import {
  genMechTreeDir,
  type MechTreeDir,
} from '@src/domain.operations/mech/invocation/genMechTreeDir';
import { getOneActorOfClone } from '@src/domain.operations/mech/invocation/getOneActorOfClone';
import { getGitRepoRootOrNull } from '@src/infra/git/getGitRepoRootOrNull';
import { CLONE_ENV_KEYS } from '@src/utils/cloneEnvKeys';

import { realpathSync } from 'node:fs';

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
  cwd: string;
  env: NodeJS.ProcessEnv;
}): Promise<ContextMechVerb> => {
  const { scopeRaw, cwd, env } = input;
  if (scopeRaw !== undefined && scopeRaw !== 'tree' && scopeRaw !== 'grove')
    throw new ConstraintError(`unknown --scope "${scopeRaw}"`, {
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
  return {
    cli: new ContextCli({ cwd, gitroot }),
    scope: scopeRaw === 'grove' ? { kind: 'grove' } : { kind: 'tree', ...tree },
    repo: root === null ? 'none' : 'here',
    tree,
    by: { actor: getOneActorOfClone({ clone, tree: gitroot }), clone },
    now: getNow(),
  };
};

/**
 * .what = that worktree's own dir in the runtime dir, for a verb that has to lock, set, or lift
 * .why = a box with none has no budgets, crons, or socks, so whoever asks is told that, and what to do
 */
export const getOneMechTreeDirOfVerb = (
  context: Pick<ContextMechVerb, 'tree'>,
): MechTreeDir => {
  const dir = genMechTreeDir({ gitroot: context.tree.tree });
  if (dir) return dir;
  throw new ConstraintError('budgets, crons, and socks need ubuntu', {
    lack: 'a runtime dir of your own, as systemd makes one at each login',
    hint: 'on ubuntu, make one that stays with: loginctl enable-linger',
  });
};
