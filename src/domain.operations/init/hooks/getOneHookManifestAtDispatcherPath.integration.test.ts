import { ConstraintError } from 'helpful-errors';
import { getError, given, then, useBeforeAll, when } from 'test-fns';

import { genSampleRepoWithBrainDir } from '@src/.test/assets/genSampleRepoWithBrainDir';

import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { getOneHookManifestAtDispatcherPath } from './getOneHookManifestAtDispatcherPath';

const genScene = genSampleRepoWithBrainDir;

describe('getOneHookManifestAtDispatcherPath', () => {
  given('[case1] a manifest written, and `.claude` a link to its dir', () => {
    const scene = useBeforeAll(async () => {
      const made = genScene({ slug: 'manifest-readback-linked' });
      writeFileSync(join(made.brainDir, 'hooks.dispatch.manifest'), '# v1\n');
      symlinkSync(
        relative(made.repoPath, made.brainDir),
        join(made.repoPath, '.claude'),
      );
      return made;
    });

    when('[t0] the manifest is read back', () => {
      then('the path reached is returned', () => {
        expect(
          getOneHookManifestAtDispatcherPath({ repoPath: scene.repoPath }),
        ).toEqual({ path: '.claude/hooks.dispatch.manifest' });
      });
    });
  });

  given('[case2] a manifest written, and `.claude` gone', () => {
    const scene = useBeforeAll(async () => {
      const made = genScene({ slug: 'manifest-readback-gone' });
      writeFileSync(join(made.brainDir, 'hooks.dispatch.manifest'), '# v1\n');
      return made;
    });

    when('[t0] the manifest is read back', () => {
      then(
        'a ConstraintError names the path written and the path reached',
        () => {
          const error = getError(() =>
            getOneHookManifestAtDispatcherPath({
              repoPath: scene.repoPath,
            }),
          );
          expect(error).toBeInstanceOf(ConstraintError);
          if (!(error instanceof ConstraintError)) throw error;
          expect(error.message).toContain(
            'not at the path the dispatcher reads',
          );
          expect(JSON.stringify(error.metadata)).toContain(
            '.claude/hooks.dispatch.manifest',
          );
          expect({
            message: error.message.split('\n'),
            metadata: error.metadata,
          }).toMatchSnapshot();
        },
      );
    });
  });

  given(
    '[case3] a manifest written, and `.claude` a link to a dir with no manifest',
    () => {
      const scene = useBeforeAll(async () => {
        const made = genScene({ slug: 'manifest-readback-elsewhere' });
        writeFileSync(join(made.brainDir, 'hooks.dispatch.manifest'), '# v1\n');
        mkdirSync(join(made.repoPath, 'elsewhere'), { recursive: true });
        symlinkSync('elsewhere', join(made.repoPath, '.claude'));
        return made;
      });

      when('[t0] the manifest is read back', () => {
        then('a ConstraintError is thrown', () => {
          const error = getError(() =>
            getOneHookManifestAtDispatcherPath({
              repoPath: scene.repoPath,
            }),
          );
          expect(error).toBeInstanceOf(ConstraintError);
          if (!(error instanceof ConstraintError)) throw error;
          expect({
            message: error.message.split('\n'),
            metadata: error.metadata,
          }).toMatchSnapshot();
        });
      });
    },
  );

  given('[case4] no manifest written, as no role declared a hook', () => {
    const scene = useBeforeAll(async () =>
      genScene({ slug: 'manifest-readback-none' }),
    );

    when('[t0] the manifest is read back', () => {
      then(
        'null is returned, since the settings hand the dispatcher naught',
        () => {
          expect(
            getOneHookManifestAtDispatcherPath({ repoPath: scene.repoPath }),
          ).toEqual(null);
        },
      );
    });
  });
});
