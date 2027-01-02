import { asTextWithLinesConverged } from '@src/infra/asTextWithLinesConverged';
import { withRepoMutex } from '@src/infra/lock/withRepoMutex';
import { setFileAtomic } from '@src/infra/setFileAtomic';

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asCountOfLinesAbsent } from './asCountOfLinesAbsent';
import { HOOKS_GITATTRIBUTES_LINES } from './constants';

/**
 * .what = findsert the `-merge` block for the generated hook files into the repo `.gitattributes`
 * .why = a rebase or a merge that meets a change on both sides of a generated file must never
 *        leave conflict lines in it; a manifest with them refuses every call (`bin/hooks.dispatch.sh`)
 *
 * .note = each line is findserted alone, so a block that an apply moved is found, never doubled
 * .note = the file is rewritten only when a line is absent; every other line is kept byte for byte
 * .note = the read and the write take the file's mutex, so a peer `rhx init` cannot drop a line
 */
export const genRepoHooksGitattributes = async (input: {
  repoPath: string;
}): Promise<{
  effect: 'FOUND' | 'APPENDED' | 'CREATED';
  linesAdded: number;
}> => {
  const path = join(input.repoPath, '.gitattributes');
  return withRepoMutex({ repoPath: input.repoPath, path }, async () => {
    const contentBefore = existsSync(path) ? readFileSync(path, 'utf8') : null;
    const contentAfter = asTextWithLinesConverged({
      content: contentBefore,
      linesAbsent: [],
      linesPresent: HOOKS_GITATTRIBUTES_LINES,
    });
    if (contentAfter === contentBefore)
      return { effect: 'FOUND' as const, linesAdded: 0 };

    setFileAtomic({ path, content: contentAfter });
    return {
      effect:
        contentBefore === null ? ('CREATED' as const) : ('APPENDED' as const),
      linesAdded: asCountOfLinesAbsent({
        lines: HOOKS_GITATTRIBUTES_LINES,
        content: contentBefore,
      }),
    };
  });
};
