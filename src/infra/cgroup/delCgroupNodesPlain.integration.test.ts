import { given, then, when } from 'test-fns';

import { genSampleCgroupNode } from '@src/.test/infra/genSampleCgroupNode';

import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { delCgroupNodesPlain } from './delCgroupNodesPlain';

describe('delCgroupNodesPlain', () => {
  const sample = genSampleCgroupNode({ slug: 'del-plain' });
  afterAll(() => sample.teardown());

  given('[case1] nodes in nodes, with no process in any', () => {
    when('[t0] the outermost is taken away', () => {
      then('all of them are gone, and twice is once', () => {
        const node = join(sample.node, 'calm');
        mkdirSync(join(node, 'a', 'b'), { recursive: true });
        mkdirSync(join(node, 'c'));
        expect(delCgroupNodesPlain({ node })).toEqual('gone');
        expect(existsSync(node)).toEqual(false);
        expect(delCgroupNodesPlain({ node })).toEqual('gone');
      });
    });
  });

  given('[case2] a process in one of them', () => {
    when('[t0] the outermost is taken away', () => {
      then('it is busy, and that process runs on', async () => {
        const node = join(sample.node, 'swell');
        const inner = join(node, 'a');
        mkdirSync(inner, { recursive: true });
        const child = spawn('sleep', ['60'], { stdio: 'ignore' });
        writeFileSync(join(inner, 'cgroup.procs'), String(child.pid));
        expect(delCgroupNodesPlain({ node })).toEqual('busy');
        expect(existsSync(inner)).toEqual(true);
        expect(child.exitCode).toEqual(null);
        child.kill();
        await once(child, 'exit');
      });
    });
  });

  given("[case3] a slice of systemd's among them", () => {
    when('[t0] it is taken away', () => {
      then('the slice stays, and what is plain below it goes', () => {
        const slice = join(sample.node, 'tide.slice');
        mkdirSync(join(slice, 'plain'), { recursive: true });
        expect(delCgroupNodesPlain({ node: slice })).toEqual('gone');
        expect(existsSync(slice)).toEqual(true);
        expect(existsSync(join(slice, 'plain'))).toEqual(false);
      });
    });
  });
});
