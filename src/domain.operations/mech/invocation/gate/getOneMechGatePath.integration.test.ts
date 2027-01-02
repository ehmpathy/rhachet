import { genTempDir, given, then, when } from 'test-fns';

import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getOneMechGatePath } from './getOneMechGatePath';

const HERE = { platform: 'linux', arch: 'x64' };

describe('getOneMechGatePath', () => {
  given('[case1] this checkout, built', () => {
    when('[t0] its gate is asked for', () => {
      then('it is the one in bin/, and it runs', () => {
        const { path } = getOneMechGatePath();
        expect(path).toEqual(join(process.cwd(), 'bin', 'mech.gate'));
        const said = execFileSync(path ?? '', ['limits']).toString('utf8');
        expect(said).toContain('settleTries\t3\n');
      });
    });
  });

  given('[case2] a box that has none to use', () => {
    const dir = genTempDir({ slug: 'mech-gate-path' });
    const unrunnable = join(dir, 'unrunnable');
    const program = join(dir, 'program');
    writeFileSync(unrunnable, '', { mode: 0o644 });
    writeFileSync(program, '', { mode: 0o755 });

    when('[t0] it is of a kind we build none for', () => {
      then('it says so, whatever is in bin/', () => {
        for (const box of [
          { platform: 'linux', arch: 'arm64' },
          { platform: 'darwin', arch: 'x64' },
        ])
          expect(getOneMechGatePath({ ...box, path: program })).toEqual({
            path: null,
            lack: 'arch',
          });
      });
    });

    when('[t1] none is there, or no one may run it', () => {
      then('it is absent', () => {
        for (const path of [join(dir, 'gone'), unrunnable])
          expect(getOneMechGatePath({ ...HERE, path })).toEqual({
            path: null,
            lack: 'absent',
          });
      });
    });
  });

  given('[case3] a program where the gate should be', () => {
    when('[t0] the box is of the kind we build it for', () => {
      then('it is that one', () => {
        const program = join(genTempDir({ slug: 'mech-gate-there' }), 'gate');
        writeFileSync(program, '', { mode: 0o755 });
        expect(getOneMechGatePath({ ...HERE, path: program })).toEqual({
          path: program,
          lack: null,
        });
      });
    });
  });
});
