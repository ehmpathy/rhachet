import { genTempDir, given, then, when } from 'test-fns';

import { execFileSync } from 'node:child_process';
import { realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getOneBinPathOf } from './getOneBinPathOf';

const BY_SOURCE = join(__dirname, '../../../bin', 'mech.gate');

describe('getOneBinPathOf', () => {
  given('[case1] node, which runs the source', () => {
    when('[t0] a bin name is asked of', () => {
      then('it is in the bin dir of the package, by the source', () => {
        expect(getOneBinPathOf({ name: 'mech.gate' })).toEqual(BY_SOURCE);
      });
    });
  });

  given('[case2] bun itself, with a program that prints its answer', () => {
    // the bun that the build compiles ours with, so what is asked here is so for what is shipped
    const bun = join(process.cwd(), 'node_modules', '.bin', 'bun');
    const dir = realpathSync(genTempDir({ slug: 'bin-path-of' }));
    const source = join(dir, 'print.ts');
    writeFileSync(
      source,
      [
        `import { getOneBinPathOf } from ${JSON.stringify(join(__dirname, 'getOneBinPathOf'))};`,
        "process.stdout.write(getOneBinPathOf({ name: 'mech.gate' }));",
        '',
      ].join('\n'),
    );

    when('[t0] bun runs the source', () => {
      then('it is by the source too, and not beside bun', () => {
        expect(String(execFileSync(bun, ['run', source]))).toEqual(BY_SOURCE);
      });
    });

    when('[t1] bun compiles it, as our build does', () => {
      then('it is beside the program', () => {
        const program = join(dir, 'print.bc');
        execFileSync(
          bun,
          [
            ...['build', source, '--compile', '--bytecode'],
            ...['--outfile', program],
          ],
          { cwd: dir, stdio: 'pipe' },
        );
        expect(String(execFileSync(program))).toEqual(join(dir, 'mech.gate'));
      });
    });
  });
});
