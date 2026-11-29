import { given, then } from 'test-fns';

import { genSampleMechFileOfRole } from '@src/.test/assets/genSampleMechFileOfRole';
import { genSampleMechLine } from '@src/.test/assets/genSampleMechLine';

import { asMechLinesOfRole } from './asMechLinesOfRole';

const GUARD_PKG = genSampleMechLine({
  name: 'guard',
  run: 'bash pkg/guard.sh',
});
const SWEEP_PKG = genSampleMechLine({
  name: 'sweep',
  run: 'bash pkg/sweep.sh',
});
const GUARD_MOD = genSampleMechLine({
  name: 'guard',
  run: 'bash mod/guard.sh',
});
const OTHER = genSampleMechLine({ name: 'other' });

const FILE_PKG = genSampleMechFileOfRole({
  repoSlug: 'ehmpathy',
  roleSlug: 'mechanic',
  lines: [GUARD_PKG, SWEEP_PKG],
});
const FILE_MOD = genSampleMechFileOfRole({
  repoSlug: '.mods',
  roleSlug: 'mechanic',
  lines: [GUARD_MOD],
});
const FILE_OTHER_ROLE = genSampleMechFileOfRole({
  repoSlug: 'ehmpathy',
  roleSlug: 'driver',
  lines: [OTHER],
});
const FILE_OTHER_REPO = genSampleMechFileOfRole({
  repoSlug: 'bhrain',
  roleSlug: 'mechanic',
  lines: [OTHER],
});
const FILE_MOD_OTHER_ROLE = genSampleMechFileOfRole({
  repoSlug: '.mods',
  roleSlug: 'driver',
  lines: [OTHER],
});

describe('asMechLinesOfRole', () => {
  given('[case1] a package role with a mod of the same role', () => {
    const lines = asMechLinesOfRole({
      mechFiles: [
        FILE_PKG,
        FILE_MOD,
        FILE_OTHER_ROLE,
        FILE_OTHER_REPO,
        FILE_MOD_OTHER_ROLE,
      ],
      repoSlug: 'ehmpathy',
      roleSlug: 'mechanic',
    });

    then('the mod line wins over the package line of its name', () => {
      expect(Array.from(lines, ({ line }) => line.run)).toEqual([
        'bash pkg/sweep.sh',
        'bash mod/guard.sh',
      ]);
    });

    then('each line names the file it was read from', () => {
      expect(Array.from(lines, ({ path }) => path)).toEqual([
        FILE_PKG.path,
        FILE_MOD.path,
      ]);
    });

    then('no line of another role or repo comes back', () => {
      expect(lines.some(({ line }) => line.name === 'other')).toBe(false);
    });
  });

  given('[case2] a package role with no mod', () => {
    then('every package line comes back, in file order', () => {
      const lines = asMechLinesOfRole({
        mechFiles: [FILE_PKG],
        repoSlug: 'ehmpathy',
        roleSlug: 'mechanic',
      });
      expect(lines).toEqual([
        { line: GUARD_PKG, path: FILE_PKG.path },
        { line: SWEEP_PKG, path: FILE_PKG.path },
      ]);
    });
  });

  given('[case3] the repo slug is .mods', () => {
    then('the mod lines come back once, with no mod layer on top', () => {
      const lines = asMechLinesOfRole({
        mechFiles: [FILE_PKG, FILE_MOD],
        repoSlug: '.mods',
        roleSlug: 'mechanic',
      });
      expect(lines).toEqual([{ line: GUARD_MOD, path: FILE_MOD.path }]);
    });
  });

  given('[case4] a mod of the role with no package file', () => {
    then('the mod lines come back alone', () => {
      const lines = asMechLinesOfRole({
        mechFiles: [FILE_MOD],
        repoSlug: 'ehmpathy',
        roleSlug: 'mechanic',
      });
      expect(lines).toEqual([{ line: GUARD_MOD, path: FILE_MOD.path }]);
    });
  });

  given('[case5] no file of the role', () => {
    then('no lines come back', () => {
      expect(
        asMechLinesOfRole({
          mechFiles: [FILE_OTHER_ROLE],
          repoSlug: 'ehmpathy',
          roleSlug: 'mechanic',
        }),
      ).toEqual([]);
    });

    then('an empty file list yields no lines', () => {
      expect(
        asMechLinesOfRole({
          mechFiles: [],
          repoSlug: 'ehmpathy',
          roleSlug: 'mechanic',
        }),
      ).toEqual([]);
    });
  });
});
