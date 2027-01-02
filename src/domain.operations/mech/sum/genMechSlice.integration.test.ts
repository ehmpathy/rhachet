import { MalfunctionError } from 'helpful-errors';
import { genTempDir, getError, given, then, when } from 'test-fns';

import { genSampleSystemdUser } from '@src/.test/infra/genSampleSystemdUser';
import { asMechNodesOfTree } from '@src/domain.operations/mech/budget/asMechNodesOfTree';
import { asMechTreeHash } from '@src/domain.operations/mech/tree/asMechTreeHash';
import { getOneCgroupDelegated } from '@src/infra/cgroup/getOneCgroupDelegated';

import { spawn } from 'node:child_process';
import { once } from 'node:events';
import {
  mkdirSync,
  readFileSync,
  realpathSync,
  rmdirSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { genMechSlice } from './genMechSlice';

// systemd reads all of this person's units at each reload, a second or more where there are many
jest.setTimeout(90_000);

const MIB = 1024 * 1024;
const LIMITS_OF_OWN = {
  'memory.max': String(32 * MIB),
  'cpu.max': '50000 100000',
  'pids.max': '16',
};

describe('genMechSlice', () => {
  const systemd = genSampleSystemdUser({ slug: 'slice' });
  const gitroot = realpathSync(genTempDir({ slug: 'slice-tree 100%' }));
  const tree8 = asMechTreeHash({ path: gitroot });
  const address = 'skill://repo=.this/role=any/skill=use.testdb';
  const nodes = asMechNodesOfTree({
    tree: tree8,
    roles: [{ ref: { repo: '.this', role: 'any' }, keepers: [address] }],
  });
  const { root } = getOneCgroupDelegated({ pid: process.pid });
  const nodeOfRole = join(root ?? '', nodes.roles[0]?.node ?? '');
  const role = nodeOfRole.split('/').at(-1) ?? '';
  const box = nodes.boxes[0]?.slice ?? '';
  const words = 'rhachet: a sum of the test';
  const context = { path: systemd.path };
  const readOf = (file: string): string =>
    readFileSync(join(nodeOfRole, file), 'utf8').trim();

  beforeAll(() => systemd.setRuntime());
  afterAll(() => systemd.teardown([tree8]));

  given('[case1] a slice that isn’t there', () => {
    when('[t0] it is asked for with a limit of ram and of cores', () => {
      then(
        'it is up where the flat file says its node is, the kernel has both, and naught else is read anew',
        async () => {
          const made = await genMechSlice(
            {
              gitroot,
              slice: role,
              words,
              limits: {
                'iron.ram.size': 'MiB 256',
                'iron.cpu.rate': 'CORE 1.5',
              },
            },
            context,
          );
          expect(made).toEqual({ node: nodeOfRole, unkept: [] });
          expect(readOf('memory.max')).toEqual(String(256 * MIB));
          expect(readOf('memory.swap.max')).toEqual('0');
          expect(readOf('cpu.max')).toEqual('150000 100000');

          // a reload is of all this person's units: seconds on a busy box, where a keeper's start waits five
          const calls = systemd.takeCalls();
          expect(calls).toContain(`start ${role}`);
          expect(calls).not.toContain('daemon-reload');
        },
      );
    });

    when('[t1] it is asked for again, alike', () => {
      then('systemd is asked one question, and told naught', async () => {
        const again = await genMechSlice(
          {
            gitroot,
            slice: role,
            words,
            limits: { 'iron.ram.size': 'MiB 256', 'iron.cpu.rate': 'CORE 1.5' },
          },
          context,
        );
        expect(again).toEqual({ node: nodeOfRole, unkept: [] });
        expect(systemd.takeCalls()).toEqual([
          `show -p ActiveState,ControlGroup,NeedDaemonReload ${role}`,
        ]);
      });
    });
  });

  given('[case2] a slice with an invocation alive in it', () => {
    const run = join(nodeOfRole, 'run');
    const child = spawn('sleep', ['60'], { stdio: 'ignore' });
    const own = join(run, 'own');

    // as the gate makes one: each node above it lets it be limited, and it has limits of its own
    beforeAll(() => {
      mkdirSync(run);
      for (const node of [
        dirname(dirname(nodeOfRole)),
        dirname(nodeOfRole),
        nodeOfRole,
        run,
      ])
        writeFileSync(
          join(node, 'cgroup.subtree_control'),
          '+cpu +memory +pids',
        );
      mkdirSync(own);
      for (const [file, text] of Object.entries(LIMITS_OF_OWN))
        writeFileSync(join(own, file), text);
      writeFileSync(join(own, 'cgroup.procs'), String(child.pid));
    });
    afterAll(async () => {
      const over = once(child, 'close');
      child.kill('SIGKILL');
      await over;
      rmdirSync(own);
      rmdirSync(run);
    });
    const expectUntouched = (): void => {
      expect(readFileSync(join(own, 'cgroup.procs'), 'utf8').trim()).toEqual(
        String(child.pid),
      );
      for (const [file, text] of Object.entries(LIMITS_OF_OWN))
        expect(readFileSync(join(own, file), 'utf8').trim()).toEqual(text);
    };

    when('[t0] two ask at once for another limit', () => {
      then(
        'it binds, systemd reads it once, and that one goes on',
        async () => {
          systemd.takeCalls();
          const ask = {
            gitroot,
            slice: role,
            words,
            limits: { 'iron.ram.size': 'MiB 128' },
          } as const;
          const both = await Promise.all([
            genMechSlice(ask, context),
            genMechSlice(ask, context),
          ]);
          for (const one of both)
            expect(one).toEqual({ node: nodeOfRole, unkept: [] });
          expect(readOf('memory.max')).toEqual(String(128 * MIB));
          expect(readOf('cpu.max')).toMatch(/^max /);
          expect(
            systemd.takeCalls().filter((call) => call === 'daemon-reload'),
          ).toHaveLength(1);
          expectUntouched();
        },
      );
    });

    when('[t1] a hand wrote another figure in the kernel', () => {
      then('its own is put back', async () => {
        writeFileSync(join(nodeOfRole, 'memory.max'), String(64 * MIB));
        const { unkept } = await genMechSlice(
          {
            gitroot,
            slice: role,
            words,
            limits: { 'iron.ram.size': 'MiB 128' },
          },
          context,
        );
        expect(unkept).toEqual([]);
        expect(readOf('memory.max')).toEqual(String(128 * MIB));
        expectUntouched();
      });
    });

    when('[t2] its limits are taken out', () => {
      then('they are lifted', async () => {
        const { unkept } = await genMechSlice(
          { gitroot, slice: role, words, limits: {} },
          context,
        );
        expect(unkept).toEqual([]);
        expect(readOf('memory.max')).toEqual('max');
        expect(readOf('memory.swap.max')).toEqual('max');
        expectUntouched();
      });
    });
  });

  given('[case3] a keeper’s box, below that slice', () => {
    when('[t0] it is asked for with a depth', () => {
      then('it may have one task more, and names its worktree', async () => {
        const made = await genMechSlice(
          { gitroot, slice: box, words, limits: { 'proc.depth': 'TASK 32' } },
          context,
        );
        expect(made).toEqual({ node: join(nodeOfRole, box), unkept: [] });
        expect(readFileSync(join(made.node, 'pids.max'), 'utf8')).toEqual(
          '33\n',
        );
        expect(systemd.getAllDropins(tree8)).toEqual(
          [`${box}.d`, `${role}.d`].sort(),
        );
      });
    });
  });

  given('[case4] a drop-in that was written, and never read by systemd', () => {
    when('[t0] the next one asks for the same', () => {
      then('systemd is told, and the limit binds', async () => {
        const ask = {
          gitroot,
          slice: role,
          words,
          limits: { 'iron.ram.size': 'MiB 96' },
        } as const;

        // one that ends at its write: its systemctl never comes to an answer
        const dir = genTempDir({ slug: 'slice-mute' });
        writeFileSync(join(dir, 'systemctl'), '#!/bin/sh\nexit 1\n', {
          mode: 0o755,
        });
        const error = await getError(
          genMechSlice(ask, { path: `${dir}:/usr/bin:/bin` }),
        );
        expect(error).toBeInstanceOf(MalfunctionError);
        expect(readOf('memory.max')).toEqual('max');

        expect((await genMechSlice(ask, context)).unkept).toEqual([]);
        expect(readOf('memory.max')).toEqual(String(96 * MIB));
      });
    });
  });
});
