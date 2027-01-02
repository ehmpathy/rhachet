import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';

import { genTempDir, given, then, when } from 'test-fns';

const RUN_JIT = join(process.cwd(), 'bin', 'run.jit');
const FLAG_DROPPED = '--experimental-transform-types';

/**
 * .mock = a `node` that says it is a version, and refuses the flag where the real one does
 * .why = a box has one node on its path, and each major rhachet supports has to start
 * .real = [case3], the node of this box
 */
const genNodeStandin = (input: {
  version: string;
  flagRefused: string | null;
}): string => {
  const dir = genTempDir({ slug: 'run-jit-node' });
  writeFileSync(
    join(dir, 'node'),
    [
      '#!/bin/sh',
      `if [ "$1" = "--version" ]; then echo "${input.version}"; exit 0; fi`,
      'for arg in "$@"; do',
      `  if [ "$arg" = "${input.flagRefused ?? ''}" ]; then echo "node: bad option: $arg" >&2; exit 9; fi`,
      'done',
      'printf "%s\\n" "$@"',
      '',
    ].join('\n'),
    { mode: 0o755 },
  );
  return dir;
};

const startVia = (input: { nodeDir: string }) => {
  const { status, stdout, stderr } = spawnSync(
    RUN_JIT,
    ['clone', 'say', 'two words'],
    {
      env: {
        ...process.env,
        PATH: [input.nodeDir, process.env.PATH ?? ''].join(delimiter),
      },
    },
  );
  return {
    exit: status,
    args: stdout.toString('utf8').trim().split('\n'),
    stderr: stderr.toString('utf8'),
  };
};

describe('bin/run.jit, on each node rhachet supports', () => {
  given('[case1] a node that can compile types out on a flag', () => {
    for (const [index, version] of ['v22.21.0', 'v24.20.0'].entries())
      when(`[t${index}] the node is ${version}`, () => {
        then('it is given the flag, and the args arrive whole', () => {
          const ran = startVia({
            nodeDir: genNodeStandin({ version, flagRefused: null }),
          });
          expect(ran).toMatchObject({ exit: 0, stderr: '' });
          expect(ran.args).toContain(FLAG_DROPPED);
          expect(ran.args.slice(-4)).toEqual([
            RUN_JIT,
            'clone',
            'say',
            'two words',
          ]);
        });
      });
  });

  given('[case2] a node that dropped the flag, and will not start on it', () => {
    for (const [index, version] of ['v26.13.1', 'v27.0.0'].entries())
      when(`[t${index}] the node is ${version}`, () => {
        then('it starts, and the args arrive whole', () => {
          const ran = startVia({
            nodeDir: genNodeStandin({ version, flagRefused: FLAG_DROPPED }),
          });
          expect(ran).toMatchObject({ exit: 0, stderr: '' });
          expect(ran.args.slice(-4)).toEqual([
            RUN_JIT,
            'clone',
            'say',
            'two words',
          ]);
        });
      });
  });

  given('[case3] the node of this box', () => {
    when('[t0] the cli is asked its usage', () => {
      then('the file is both a shell line and a program node can read', () => {
        const { status, stdout } = spawnSync(RUN_JIT, ['init', '--help']);
        expect(status).toEqual(0);
        expect(stdout.toString('utf8')).toContain('Usage: rhachet init');
      });
    });
  });
});
