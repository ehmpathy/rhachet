import { asActorOndiskDirName } from '@src/domain.operations/actor/enrolled/asActorOndiskDirName';
import {
  ACTOR_BRAIN_DIR_NAME,
  REPO_ACTOR_DIR_NAME,
} from '@src/domain.operations/actor/enrolled/constants';
import { getOneRepoActorExid } from '@src/domain.operations/actor/enrolled/getOneRepoActorExid';

import { findsertDirGitignore } from './findsertDirGitignore';
import type { LinkResult } from './findsertFile';

const GITIGNORE_HEADER = `# .what = tells git to ignore this dir
# .why = holds ephemeral, local-only runtime state, never source
#   - enrolled-actor records + caches are host-local
#   - regenerated on demand; none of it belongs in git history
# .note = safe to delete; rhachet recreates it as needed
`;

const GITIGNORE_CONTENT = `${GITIGNORE_HEADER}*
`;

/**
 * .what = the `.actors` self-ignore: every direct child ignored, save the repo
 *   actor's brain dir, which holds the repo's tracked brain config (D10)
 * .why = the patterns are anchored (`/*`), so the root `.gitignore` patterns
 *   (`*.local.json`, `*.bak.*`) still apply inside the repo actor dir. the file converges
 *   whole, so a negation for a prior repo actor dir (the legacy `slug=.default`, or a
 *   former `ambient:` actor) drops on the next write
 * .why = `actor.json`, `roles.foci.json` and `brain/.claude/` are re-included; the brain
 *   dir's own allowlist `.gitignore` picks its tracked names. the record is the repo's
 *   definition of the ambient roles and the foci beside it say which subject of each role
 *   boots; only `rhx init` writes either, so both are reviewed in a pr, and a fresh clone
 *   boots the same roles at the same foci with a bare `prepare:rhachet`. the runtime records
 *   (`roles/`, `clones/`) derive from a run and stay ignored, as in every other actor dir
 * .note = git never re-includes a path under an excluded dir, so each level is
 *   re-included, then its children ignored, one level at a time
 * .note = the last level, `brain/.claude/`, is re-included with no `/*` after it, on
 *   purpose: the brain dir writes its own allowlist `.gitignore` (`setRepoActorBrainDir`),
 *   which ignores all and re-includes only the boot doors and the settings names, so
 *   claude's runtime state and credential link never reach git
 */
const asActorsGitignoreContentSelf = (input: {
  repoActorDirName: string;
}): string => {
  const dir = input.repoActorDirName;
  return `${GITIGNORE_HEADER}# .note = the repo actor's brain dir is the one exception: it holds the ambient roles' brain config
/*
!/.gitignore
!/${dir}/
/${dir}/*
!/${dir}/actor.json
!/${dir}/roles.foci.json
!/${dir}/${ACTOR_BRAIN_DIR_NAME}/
/${dir}/${ACTOR_BRAIN_DIR_NAME}/*
!/${dir}/${ACTOR_BRAIN_DIR_NAME}/.claude/
`;
};

/**
 * .what = creates a self-ignore .gitignore inside a .agent ephemeral dir
 *   (e.g. .agent/.actors, .agent/.cache)
 * .why = these dirs hold ephemeral host-local state, never source — a self-ignore
 *   keeps them out of git history in every repo `.agent` lands in, and leaves the
 *   consumer's root .gitignore untouched
 *
 * .note = `.actors` spares its repo actor dir from both the ignore and the
 *   create-time untrack; every other dir ignores all it holds
 * .note = `.actors` takes the repo path from its caller, so the spared repo actor dir is never
 *   derived from the shape of a path string
 */
export const findsertAgentEphemeralGitignore = (
  input:
    | { dir: string; kind: 'cache' }
    | { dir: string; kind: 'actors'; repoPath: string },
): LinkResult => {
  // a cache dir ignores all it holds
  if (input.kind === 'cache')
    return findsertDirGitignore({
      dir: input.dir,
      content: GITIGNORE_CONTENT,
      spare: [],
    });

  // the actors dir spares the repo actor dir, named by the repo the caller holds
  const repoActorDirName = asActorOndiskDirName({
    exid: getOneRepoActorExid({ repoPath: input.repoPath }),
  });
  return findsertDirGitignore({
    dir: input.dir,
    content: asActorsGitignoreContentSelf({ repoActorDirName }),
    spare: [repoActorDirName],
  });
};

/**
 * .what = exports the gitignore content for a test to assert against
 * .why = enables a test to verify exact content match
 * .note = the actors content is the one with no manifest — the repo actor `repo=ambient`
 */
export const AGENT_EPHEMERAL_GITIGNORE_CONTENT = GITIGNORE_CONTENT;
export const AGENT_ACTORS_GITIGNORE_CONTENT = asActorsGitignoreContentSelf({
  repoActorDirName: REPO_ACTOR_DIR_NAME,
});
