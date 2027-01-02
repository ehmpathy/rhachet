import { ConstraintError } from 'helpful-errors';
import {
  genTempDir,
  getError,
  given,
  then,
  useBeforeAll,
  useThen,
  when,
} from 'test-fns';

import { asTempDirMasked } from '@src/.test/infra/asTempDirMasked';

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getOneRoleModSpec } from './getOneRoleModSpec';

/**
 * .what = a temp repo whose `.agent/repo=.mods/role=surfer/` dir holds only the given files
 */
const genRepoWithModDir = (input: {
  files: Array<{ rel: string; content: string }>;
}): string => {
  const cwd = genTempDir({ slug: 'role-mod-spec' });
  const modDir = join(cwd, '.agent', 'repo=.mods', 'role=surfer');
  mkdirSync(join(modDir, 'briefs'), { recursive: true });
  input.files.forEach((file) =>
    writeFileSync(join(modDir, file.rel), file.content),
  );
  return cwd;
};

describe('getOneRoleModSpec', () => {
  given('[case1] a mod dir that holds no boot.yml', () => {
    const scene = useBeforeAll(async () => ({
      cwd: genRepoWithModDir({
        files: [{ rel: 'briefs/rule.require.surf-wax.md', content: 'wax' }],
      }),
    }));

    when('[t0] its spec is read', () => {
      const refusal = useThen('it is read', async () => ({
        error: await getError(async () =>
          getOneRoleModSpec({ cwd: scene.cwd, role: 'surfer' }),
        ),
      }));

      then(
        'it is refused: the mod names no role, and the fix names the boot.yml to add',
        () => {
          expect(refusal.error).toBeInstanceOf(ConstraintError);
          expect(refusal.error.message).toContain(
            'the mod of role=surfer is refused',
          );
          expect(refusal.error.message).toContain('it holds no boot.yml');
          expect(refusal.error.message).toContain(
            'add .agent/repo=.mods/role=surfer/boot.yml',
          );
          expect(
            asTempDirMasked({
              of: refusal.error.message,
              dir: scene.cwd,
              into: '/TMP_REPO',
            }),
          ).toMatchSnapshot();
        },
      );
    });
  });

  given('[case2] a mod dir with a boot.yml, a brief, and a mech.yml', () => {
    const scene = useBeforeAll(async () => ({
      cwd: genRepoWithModDir({
        files: [
          { rel: 'boot.yml', content: 'of: surfer\n' },
          { rel: 'mech.yml', content: 'budget: { time: { wall: PT9M } }\n' },
          { rel: 'briefs/rule.require.surf-wax.md', content: 'wax' },
        ],
      }),
    }));

    when('[t0] its spec is read', () => {
      const read = useThen('it is read', async () =>
        getOneRoleModSpec({ cwd: scene.cwd, role: 'surfer' }),
      );

      then('the mech.yml is no file the mod ships into a view', () => {
        expect(read.filesMod).toEqual(['briefs/rule.require.surf-wax.md']);
      });
    });
  });

  given('[case3] a mod dir with a boot.yml and a brief', () => {
    const scene = useBeforeAll(async () => ({
      cwd: genRepoWithModDir({
        files: [
          { rel: 'boot.yml', content: 'of: surfer\n' },
          { rel: 'briefs/rule.require.surf-wax.md', content: 'wax' },
        ],
      }),
    }));

    when('[t0] its spec is read', () => {
      const read = useThen('it is read', async () =>
        getOneRoleModSpec({ cwd: scene.cwd, role: 'surfer' }),
      );

      then(
        'the spec names the role, and the brief is a file the mod ships',
        () => {
          expect(read.spec.of.role).toEqual('surfer');
          expect(read.filesMod).toEqual(['briefs/rule.require.surf-wax.md']);
        },
      );
    });
  });
});
