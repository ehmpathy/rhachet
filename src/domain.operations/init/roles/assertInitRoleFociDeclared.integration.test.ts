import { ConstraintError } from 'helpful-errors';
import { getError, given, then, useBeforeAll, when } from 'test-fns';

import { genSampleRepoWithSubjects } from '@src/.test/assets/genSampleRepoWithSubjects';
import { ContextCli } from '@src/domain.objects/ContextCli';
import { getRoleDeltas } from '@src/domain.operations/roles/deltas/getRoleDeltas';

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { assertInitRoleFociDeclared } from './assertInitRoleFociDeclared';

/**
 * .what = a repo whose role `any` declares flow and lean, with this replay in its `package.json`
 */
const genRepoWithReplay = (input: { command: string }) => {
  const repoPath = genSampleRepoWithSubjects({
    slug: 'assertInitRoleFociDeclared',
  });
  writeFileSync(
    join(repoPath, 'package.json'),
    JSON.stringify({ scripts: { 'prepare:rhachet': input.command } }),
  );
  return { context: new ContextCli({ cwd: repoPath, gitroot: repoPath }) };
};

describe('assertInitRoleFociDeclared', () => {
  given('[case1] a replay that names a subject its role dropped', () => {
    const scene = useBeforeAll(async () =>
      genRepoWithReplay({
        command: 'rhachet init --roles any::gone zeta::flow',
      }),
    );

    when('[t0] the replay runs', () => {
      then('it goes on, for a role whose subject is gone', async () => {
        await assertInitRoleFociDeclared(
          { deltas: getRoleDeltas({ tokens: ['any::gone'] }) },
          scene.context,
        );
      });

      then('it goes on, for a role that has no subjects left', async () => {
        await assertInitRoleFociDeclared(
          { deltas: getRoleDeltas({ tokens: ['any::gone', 'zeta::flow'] }) },
          scene.context,
        );
      });
    });

    when('[t1] a person types a subject that neither names', () => {
      then('it is refused, and names that one alone', async () => {
        const error = await getError(
          assertInitRoleFociDeclared(
            { deltas: getRoleDeltas({ tokens: ['any::gone', 'any::nope'] }) },
            scene.context,
          ),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain(
          "role 'any' declares no subject 'nope'",
        );
        expect(error.message).toContain('focus one of: any::flow, any::lean');
      });
    });
  });

  given('[case2] a replay that names the role at a declared subject', () => {
    const scene = useBeforeAll(async () =>
      genRepoWithReplay({ command: 'rhachet init --roles any::flow' }),
    );

    when('[t0] a person types a subject its role does not declare', () => {
      then('it is refused', async () => {
        const error = await getError(
          assertInitRoleFociDeclared(
            { deltas: getRoleDeltas({ tokens: ['+any::gone'] }) },
            scene.context,
          ),
        );
        expect(error).toBeInstanceOf(ConstraintError);
      });
    });
  });
});
