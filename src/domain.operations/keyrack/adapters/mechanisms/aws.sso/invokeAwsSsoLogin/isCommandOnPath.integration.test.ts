import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { isCommandOnPath } from './isCommandOnPath';

/**
 * .what = a PATH of four dirs, each a different reason a command is or is not found
 * .why = the check reads the filesystem; each errno it allowlists needs a dir that throws it
 */
const genPathScene = () => {
  const root = genTempDir({ slug: 'isCommandOnPath' });

  // a dir with an executable `tool`
  const dirExec = join(root, 'exec');
  mkdirSync(dirExec, { recursive: true });
  writeFileSync(join(dirExec, 'tool'), '#!/bin/sh\n');
  chmodSync(join(dirExec, 'tool'), 0o755);

  // a dir with a `plain` file that is not executable (EACCES)
  const dirPlain = join(root, 'plain');
  mkdirSync(dirPlain, { recursive: true });
  writeFileSync(join(dirPlain, 'plain'), 'not a program\n');
  chmodSync(join(dirPlain, 'plain'), 0o644);

  // a PATH entry that is a file, not a dir (ENOTDIR)
  const entryFile = join(root, 'not-a-dir');
  writeFileSync(entryFile, '');

  // a PATH entry that does not exist (ENOENT)
  const entryAbsent = join(root, 'absent');

  return {
    path: [entryAbsent, entryFile, dirPlain, dirExec].join(delimiter),
  };
};

describe('isCommandOnPath', () => {
  given(
    '[case1] a PATH with an absent dir, a file, a plain file, and a program',
    () => {
      const pathBefore = process.env['PATH'];
      const scene = useBeforeAll(async () => genPathScene());
      beforeEach(() => {
        process.env['PATH'] = scene.path;
      });
      afterEach(() => {
        process.env['PATH'] = pathBefore;
      });

      when('[t0] an executable on a later PATH dir is checked', () => {
        then('it is found, past the entries that throw', () => {
          expect(isCommandOnPath({ command: 'tool' })).toEqual(true);
        });
      });

      when('[t1] a file that is not executable is checked', () => {
        then('it is not found', () => {
          expect(isCommandOnPath({ command: 'plain' })).toEqual(false);
        });
      });

      when('[t2] a name no dir holds is checked', () => {
        then('it is not found', () => {
          expect(isCommandOnPath({ command: 'aws-absent' })).toEqual(false);
        });
      });
    },
  );

  given('[case2] an empty PATH', () => {
    const pathBefore = process.env['PATH'];
    beforeEach(() => {
      process.env['PATH'] = '';
    });
    afterEach(() => {
      process.env['PATH'] = pathBefore;
    });

    when('[t0] any command is checked', () => {
      then('it is not found', () => {
        expect(isCommandOnPath({ command: 'tool' })).toEqual(false);
      });
    });
  });
});
