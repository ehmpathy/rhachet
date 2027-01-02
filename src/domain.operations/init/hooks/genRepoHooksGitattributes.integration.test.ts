import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { HOOKS_GITATTRIBUTES_LINES } from './constants';
import { genRepoHooksGitattributes } from './genRepoHooksGitattributes';

const BLOCK = `${HOOKS_GITATTRIBUTES_LINES.join('\n')}\n`;

describe('genRepoHooksGitattributes', () => {
  given('[case1] a repo with no .gitattributes', () => {
    const scene = useBeforeAll(async () => {
      const repo = genTempDir({
        slug: 'hooks-gitattributes-absent',
        git: true,
      });
      const result = await genRepoHooksGitattributes({ repoPath: repo });
      return { repo, result };
    });

    when('[t0] the block is findserted', () => {
      then('the file is created with the block alone', () => {
        expect(scene.result).toEqual({ effect: 'CREATED', linesAdded: 3 });
        expect(
          readFileSync(join(scene.repo, '.gitattributes'), 'utf8'),
        ).toEqual(BLOCK);
      });
    });
  });

  given('[case2] a .gitattributes with lines of its own', () => {
    const own = '* text=auto\npnpm-lock.yaml merge=theirs\n';
    const scene = useBeforeAll(async () => {
      const repo = genTempDir({ slug: 'hooks-gitattributes-own', git: true });
      writeFileSync(join(repo, '.gitattributes'), own, 'utf8');
      const result = await genRepoHooksGitattributes({ repoPath: repo });
      const rerun = await genRepoHooksGitattributes({ repoPath: repo });
      return { repo, result, rerun };
    });

    when('[t0] the block is findserted', () => {
      then('the block lands last and every prior line is kept', () => {
        expect(scene.result).toEqual({ effect: 'APPENDED', linesAdded: 3 });
        expect(
          readFileSync(join(scene.repo, '.gitattributes'), 'utf8'),
        ).toEqual(`${own}${BLOCK}`);
      });
    });

    when('[t1] it runs again', () => {
      then('naught changes', () => {
        expect(scene.rerun).toEqual({ effect: 'FOUND', linesAdded: 0 });
        expect(
          readFileSync(join(scene.repo, '.gitattributes'), 'utf8'),
        ).toEqual(`${own}${BLOCK}`);
      });
    });
  });

  given('[case3] a block that an apply of the standard moved up', () => {
    const scene = useBeforeAll(async () => {
      const repo = genTempDir({ slug: 'hooks-gitattributes-moved', git: true });
      const moved = `${BLOCK}# [git] \n* text=auto\n`;
      writeFileSync(join(repo, '.gitattributes'), moved, 'utf8');
      const result = await genRepoHooksGitattributes({ repoPath: repo });
      return { repo, moved, result };
    });

    when('[t0] the block is findserted', () => {
      then('each line is found, the file is byte for byte the same', () => {
        expect(scene.result).toEqual({ effect: 'FOUND', linesAdded: 0 });
        expect(
          readFileSync(join(scene.repo, '.gitattributes'), 'utf8'),
        ).toEqual(scene.moved);
      });
    });
  });

  given('[case4] a file whose last line lacks a newline', () => {
    const scene = useBeforeAll(async () => {
      const repo = genTempDir({ slug: 'hooks-gitattributes-nonl', git: true });
      writeFileSync(join(repo, '.gitattributes'), '* text=auto', 'utf8');
      const result = await genRepoHooksGitattributes({ repoPath: repo });
      return { repo, result };
    });

    when('[t0] the block is findserted', () => {
      then('a newline is added before the block', () => {
        expect(scene.result).toEqual({ effect: 'APPENDED', linesAdded: 3 });
        expect(
          readFileSync(join(scene.repo, '.gitattributes'), 'utf8'),
        ).toEqual(`* text=auto\n${BLOCK}`);
      });
    });
  });
});
