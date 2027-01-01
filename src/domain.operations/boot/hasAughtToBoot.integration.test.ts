import { genTempDir, given, then, when } from 'test-fns';

import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { hasAughtToBoot } from './hasAughtToBoot';

/** a role's two dirs, with the files given to each; a name that ends in `*` is a skill that can run */
const genRoleDirs = (input: {
  slug: string;
  briefs: string[];
  skills: string[];
}): { dirsOfBriefs: string[]; dirsOfSkills: string[] } => {
  const root = genTempDir({ slug: input.slug });
  const dirsOfBriefs = [join(root, 'briefs')];
  const dirsOfSkills = [join(root, 'skills')];
  mkdirSync(dirsOfBriefs[0]!, { recursive: true });
  mkdirSync(dirsOfSkills[0]!, { recursive: true });
  for (const name of input.briefs)
    writeFileSync(join(dirsOfBriefs[0]!, name), 'paddle out at dawn\n');
  for (const name of input.skills) {
    const path = join(dirsOfSkills[0]!, name.replace(/\*$/, ''));
    writeFileSync(path, '#!/bin/sh\necho hi\n');
    chmodSync(path, name.endsWith('*') ? 0o755 : 0o644);
  }
  return { dirsOfBriefs, dirsOfSkills };
};

describe('hasAughtToBoot', () => {
  given('[case1] a role with no file at all', () => {
    const dirs = genRoleDirs({ slug: 'aught-none', briefs: [], skills: [] });
    when('[t0] it is asked', () => {
      then('it has naught to boot', () => {
        expect(hasAughtToBoot(dirs)).toEqual(false);
      });
    });
  });

  given(
    '[case2] a role whose one file is a dotfile, as an empty dir keeps',
    () => {
      const dirs = genRoleDirs({
        slug: 'aught-dotfile',
        briefs: ['.gitkeep'],
        skills: [],
      });
      when('[t0] it is asked', () => {
        then('a dotfile is no brief, so it has naught to boot', () => {
          expect(hasAughtToBoot(dirs)).toEqual(false);
        });
      });
    },
  );

  given('[case3] a role with a brief', () => {
    const dirs = genRoleDirs({
      slug: 'aught-brief',
      briefs: ['howto.surf.md'],
      skills: [],
    });
    when('[t0] it is asked', () => {
      then('it has aught to boot', () => {
        expect(hasAughtToBoot(dirs)).toEqual(true);
      });
    });
  });

  given('[case4] a role whose one skill file cannot run', () => {
    const dirs = genRoleDirs({
      slug: 'aught-notes',
      briefs: [],
      skills: ['notes.txt'],
    });
    when('[t0] it is asked', () => {
      then(
        'a note beside the skills is no skill, so it has naught to boot',
        () => {
          expect(hasAughtToBoot(dirs)).toEqual(false);
        },
      );
    });
  });

  given('[case5] a role with a skill that can run, and no brief', () => {
    const dirs = genRoleDirs({
      slug: 'aught-skill',
      briefs: [],
      skills: ['say.hello.sh*'],
    });
    when('[t0] it is asked', () => {
      then('it has aught to boot', () => {
        expect(hasAughtToBoot(dirs)).toEqual(true);
      });
    });
  });
});
