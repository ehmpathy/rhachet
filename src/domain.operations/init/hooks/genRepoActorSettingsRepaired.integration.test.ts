import { given, then, useBeforeAll, when } from 'test-fns';

import { genSampleRepoWithBrainDir } from '@src/.test/assets/genSampleRepoWithBrainDir';
import { setSceneGitRun } from '@src/.test/assets/setSceneGitRun';

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { genRepoActorSettingsRepaired } from './genRepoActorSettingsRepaired';

const git = setSceneGitRun;

const genScene = (input: { slug: string }) => {
  const { repoPath, brainDir } = genSampleRepoWithBrainDir(input);
  const path = join(brainDir, 'settings.of.repo.json');
  return { repoPath, path, pathRel: relative(repoPath, path) };
};

describe('genRepoActorSettingsRepaired', () => {
  given('[case0] a settings file that parses', () => {
    const scene = useBeforeAll(async () => {
      const made = genScene({ slug: 'settings-repair-found' });
      writeFileSync(made.path, '{"theme":"x"}\n');
      const result = await genRepoActorSettingsRepaired({
        repoPath: made.repoPath,
      });
      return { ...made, result };
    });

    when('[t0] it is repaired', () => {
      then('it is left as it is', () => {
        expect(scene.result).toEqual({ effect: 'FOUND' });
        expect(readFileSync(scene.path, 'utf8')).toEqual('{"theme":"x"}\n');
      });
    });
  });

  given('[case1] a settings file that is absent', () => {
    const scene = useBeforeAll(async () => {
      const made = genScene({ slug: 'settings-repair-absent' });
      const result = await genRepoActorSettingsRepaired({
        repoPath: made.repoPath,
      });
      return { ...made, result };
    });

    when('[t0] it is repaired', () => {
      then('it is left absent, and no file is made', () => {
        expect(scene.result).toEqual({ effect: 'FOUND' });
        expect(existsSync(scene.path)).toEqual(false);
      });
    });
  });

  given(
    '[case2] a settings file with merge conflict lines, in no merge',
    () => {
      const scene = useBeforeAll(async () => {
        const made = genScene({ slug: 'settings-repair-conflict-lines' });
        writeFileSync(
          made.path,
          '<<<<<<< HEAD\n{"a":1}\n=======\n{"b":2}\n>>>>>>> main\n',
        );
        const result = await genRepoActorSettingsRepaired({
          repoPath: made.repoPath,
        });
        return { ...made, result };
      });

      when('[t0] it is repaired', () => {
        then('it is replaced by an empty object, and names its path', () => {
          expect(scene.result).toEqual({
            effect: 'REPAIRED',
            path: scene.pathRel,
            pathKept: `${scene.pathRel}.unparsed`,
            source: 'EMPTY',
            keysLost: [],
          });
          expect(JSON.parse(readFileSync(scene.path, 'utf8'))).toEqual({});
          // the text it replaced is kept beside it, whole
          expect(readFileSync(`${scene.path}.unparsed`, 'utf8')).toContain(
            '<<<<<<<',
          );
        });
      });
    },
  );

  given('[case3] a real conflict that `-merge` left unmerged', () => {
    const scene = useBeforeAll(async () => {
      const made = genScene({ slug: 'settings-repair-stage2' });
      const { repoPath, path, pathRel } = made;
      git({
        cwd: repoPath,
        args: ['config', 'user.email', 'test@example.com'],
      });
      git({ cwd: repoPath, args: ['config', 'user.name', 'Test Human'] });
      writeFileSync(join(repoPath, '.gitattributes'), `${pathRel} -merge\n`);
      writeFileSync(path, '{"base":true}\n');
      git({ cwd: repoPath, args: ['add', '.'] });
      git({ cwd: repoPath, args: ['commit', '-m', 'base'] });
      git({ cwd: repoPath, args: ['checkout', '-b', 'other'] });
      writeFileSync(path, '{"base":true,"other":true}\n');
      git({ cwd: repoPath, args: ['commit', '-am', 'other'] });
      git({ cwd: repoPath, args: ['checkout', '-'] });
      writeFileSync(path, '{"base":true,"ours":true}\n');
      git({ cwd: repoPath, args: ['commit', '-am', 'ours'] });
      // the merge stops on the conflict, as `-merge` declares: git exits 1, and any other exit surfaces
      git({ cwd: repoPath, args: ['merge', 'other'], exits: [1] });
      writeFileSync(path, '<<<<<<< HEAD\nnot json\n>>>>>>> other\n');
      const result = await genRepoActorSettingsRepaired({ repoPath });
      return { ...made, result };
    });

    when('[t0] it is repaired', () => {
      then(
        'stage 2, the side git kept, is taken; the keys of the other side are named',
        () => {
          expect(scene.result).toEqual({
            effect: 'REPAIRED',
            path: scene.pathRel,
            pathKept: `${scene.pathRel}.unparsed`,
            source: 'STAGE_2',
            keysLost: ['other'],
          });
          expect(JSON.parse(readFileSync(scene.path, 'utf8'))).toEqual({
            base: true,
            ours: true,
          });
        },
      );
    });
  });

  given(
    '[case4] a real conflict whose kept side (stage 2) does not parse',
    () => {
      const scene = useBeforeAll(async () => {
        const made = genScene({ slug: 'settings-repair-stage2-unparsable' });
        const { repoPath, path, pathRel } = made;
        git({
          cwd: repoPath,
          args: ['config', 'user.email', 'test@example.com'],
        });
        git({ cwd: repoPath, args: ['config', 'user.name', 'Test Human'] });
        writeFileSync(join(repoPath, '.gitattributes'), `${pathRel} -merge\n`);
        writeFileSync(path, '{"base":true}\n');
        git({ cwd: repoPath, args: ['add', '.'] });
        git({ cwd: repoPath, args: ['commit', '-m', 'base'] });
        git({ cwd: repoPath, args: ['checkout', '-b', 'other'] });
        writeFileSync(path, '{"base":true,"other":true}\n');
        git({ cwd: repoPath, args: ['commit', '-am', 'other'] });
        git({ cwd: repoPath, args: ['checkout', '-'] });
        writeFileSync(path, '{"base":true,\n');
        git({ cwd: repoPath, args: ['commit', '-am', 'ours, cut short'] });
        git({ cwd: repoPath, args: ['merge', 'other'], exits: [1] });
        const result = await genRepoActorSettingsRepaired({ repoPath });
        return { ...made, result };
      });

      when('[t0] it is repaired', () => {
        then(
          'the file becomes an empty object, and the keys of the other side are named',
          () => {
            expect(scene.result).toEqual({
              effect: 'REPAIRED',
              path: scene.pathRel,
              pathKept: `${scene.pathRel}.unparsed`,
              source: 'EMPTY',
              keysLost: ['base', 'other'],
            });
            expect(JSON.parse(readFileSync(scene.path, 'utf8'))).toEqual({});
          },
        );
      });
    },
  );
});
