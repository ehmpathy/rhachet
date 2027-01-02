import { CLAUDE_SETTINGS_FILENAMES } from '@src/domain.operations/brains/claudeCodeSettings';
import { HOOK_DISPATCH } from '@src/domain.operations/brains/dispatch/constants';

/**
 * .what = the lines that keep git from a merge conflict line in the two generated hook files
 * .why = `-merge` keeps one whole side and leaves the path unmerged, so the file at a stop is
 *        valid, with every guard that side had; `rhx init --hooks` rewrites it from the roles
 *
 * .note = the block is untagged, the repo's own: declapract's `rhachet` practice owns a block
 *         headed `# [rhachet] `, drops that header on each fix, and lifts each line it did not
 *         author to the bottom. an untagged block stays verbatim, last, so an apply never moves it
 */
export const HOOKS_GITATTRIBUTES_LINES = [
  '# rhachet hooks — `rhx init --hooks` writes these two files; on a merge keep one whole side, then rerun it',
  `.agent/.actors/*/brain/.claude/${HOOK_DISPATCH.manifest} -merge`,
  `.agent/.actors/*/brain/.claude/${CLAUDE_SETTINGS_FILENAMES.repo} -merge`,
];
