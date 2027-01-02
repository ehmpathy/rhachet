import { MalfunctionError } from 'helpful-errors';
import { given, then, when } from 'test-fns';

import { genSampleCgroupNode } from '@src/.test/infra/genSampleCgroupNode';

import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

/** a process that begins in a node, asks to leave, and says where it is then */
const askFrom = (input: {
  node: string;
  under: string[];
  into: string;
}): { place: string; at: string } => {
  const program = [
    `const { setProcOutOfCgroup } = require(${JSON.stringify(join(__dirname, 'setProcOutOfCgroup'))});`,
    `const { place } = setProcOutOfCgroup(${JSON.stringify({ under: input.under, into: input.into })});`,
    `const at = require('node:fs').readFileSync('/proc/self/cgroup', 'utf8').trim();`,
    `process.stdout.write(JSON.stringify({ place, at }));`,
  ].join('\n');
  const child = spawnSync('bash', [
    '-c',
    'echo $$ > "$0/cgroup.procs"; exec "$1" -r tsx/cjs -e "$2"',
    input.node,
    process.execPath,
    program,
  ]);
  if (child.status !== 0)
    throw new MalfunctionError('the process did not say where it is', {
      status: child.status,
      stderr: child.stderr.toString('utf8'),
    });
  return JSON.parse(child.stdout.toString('utf8'));
};

describe('setProcOutOfCgroup', () => {
  const sample = genSampleCgroupNode({ slug: 'out' });
  const from = join(sample.node, 'tree', 'invocation', 'own');
  mkdirSync(from, { recursive: true });
  afterAll(() => sample.teardown());

  given('[case1] a process deep below one of the nodes named', () => {
    when('[t0] it asks to leave', () => {
      then('it is in the other one, which is made for it', () => {
        const into = `${sample.name}/clones`;
        const { place, at } = askFrom({
          node: from,
          under: ['no-such-node', `${sample.name}/tree`],
          into,
        });
        expect(place).toEqual('moved');
        expect(at.endsWith(`/${into}`)).toEqual(true);
      });
    });
  });

  given('[case2] a process below none of them', () => {
    when('[t0] it asks to leave', () => {
      then('it stays, by a name that only begins alike too', () => {
        const { place, at } = askFrom({
          node: from,
          under: [`${sample.name}/tr`, `${sample.name}/clones`],
          into: `${sample.name}/clones`,
        });
        expect(place).toEqual('elsewhere');
        expect(at.endsWith('/tree/invocation/own')).toEqual(true);
      });
    });
  });

  given('[case3] a node that takes no one', () => {
    when('[t0] it asks to leave for that one', () => {
      then('it is stuck, says so, and goes on', () => {
        const shut = join(sample.node, 'shut');
        mkdirSync(shut);
        chmodSync(join(shut, 'cgroup.procs'), 0o400);
        const { place, at } = askFrom({
          node: from,
          under: [`${sample.name}/tree`],
          into: `${sample.name}/shut`,
        });
        expect(place).toEqual('stuck');
        expect(at.endsWith('/tree/invocation/own')).toEqual(true);
      });
    });
  });
});
