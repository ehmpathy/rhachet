import { given, then, useBeforeAll, when } from 'test-fns';

import { genSampleMechGate } from '@src/.test/infra/genSampleMechGate';
import { genSampleSystemdUser } from '@src/.test/infra/genSampleSystemdUser';
import { asKeyrackDaemonPidPath } from '@src/domain.operations/keyrack/daemon/infra/asKeyrackDaemonPidPath';

import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

jest.setTimeout(60_000);

/** a skill's own program, that wakes the daemon as `rhx keyrack unlock` does, and waits till it serves */
const WAKES = `
  const { spawnKeyrackDaemonBackground } = require(process.env.SVC);
  const { existsSync } = require('node:fs');
  spawnKeyrackDaemonBackground({ socketPath: process.env.SOCK });
  const wait = setInterval(() => existsSync(process.env.PIDFILE) && clearInterval(wait), 50);
`;

const HELLO_OF_WALL = '  say.hello: { budget: { time: { wall: PT50S } } }';

/** a role with a keeper has its nodes as slices of systemd's, and so are those of each peer of it (`[i010]`) */
const TEST_CASES = [
  {
    description: '[case1] a skill with a budget, that wakes the daemon',
    slug: 'gate-keyrack',
    own: ['skills:', HELLO_OF_WALL],
    nodes: 'plain',
    at: '/rhachet/',
  },
  {
    description: '[case2] the same, where its role has a keeper',
    slug: 'gate-keyrack-slice',
    own: [
      'skills:',
      HELLO_OF_WALL,
      '  use.testdb: { keeper: { reason: tests in later turns share one postgres } }',
    ],
    nodes: 'of-systemd',
    at: '/rhachet.slice/',
  },
] as const;

describe('mech.gate, and the keyrack daemon', () => {
  for (const thisCase of TEST_CASES)
    given(thisCase.description, () => {
      const scene = useBeforeAll(async () => {
        const { slug } = thisCase;
        const gate = await genSampleMechGate({
          slug,
          files: { own: [...thisCase.own] },
          ...(thisCase.nodes === 'of-systemd'
            ? { systemd: genSampleSystemdUser({ slug }) }
            : {}),
        });
        gate.setPeerReal();

        // a longer one is cut short, to a path that each run of this shares, and one left there blocks them all
        // .tempdir.exempt = unix socket path cap (~108 bytes); removed by this file's afterAll
        const dir = mkdtempSync('/tmp/kgk-');
        const socketPath = join(dir, 'd.sock');
        const pidPath = asKeyrackDaemonPidPath({ socketPath });
        const said = await gate.invoke({
          does: `cat /proc/self/cgroup; cd '${process.cwd()}' && '${process.execPath}' -r tsx/cjs -e "$WAKES"`,
          env: {
            WAKES,
            SOCK: socketPath,
            PIDFILE: pidPath,
            SVC: join(__dirname, '../../../keyrack/daemon/svc'),
          },
        });
        const pid = Number(readFileSync(pidPath, 'utf8'));
        return { gate, said, pid, dir };
      });
      afterAll(() => {
        process.kill(scene.pid, 'SIGTERM');
        rmSync(scene.dir, { recursive: true, force: true });
        scene.gate.teardown();
      });

      when('[t0] the skill is over', () => {
        then('the skill was in a node of that sort', () =>
          expect(scene.said.stdout).toContain(thisCase.at),
        );
        then('the daemon serves on, in a node of its own', () => {
          expect(readFileSync(`/proc/${scene.pid}/cgroup`, 'utf8')).toMatch(
            /\/rhachet\.keyrack\n$/,
          );
        });
        then('the daemon is no orphan of it, and none of it is alive', () => {
          // run from source, the daemon has a loader beside it that is one. a package's has none
          expect(scene.said.exit).toEqual(0);
          expect(scene.said.say).not.toContain(`pid ${scene.pid} `);
          expect(scene.said.verdicts).toEqual(['began', 'ended']);
          expect(scene.gate.getAllPids()).toEqual([]);
        });
        then('the daemon was told naught of that invocation', () => {
          const env = readFileSync(`/proc/${scene.pid}/environ`, 'utf8');
          expect(env).not.toContain('RHACHET_MECH_');
          expect(env).not.toContain('mech.refuse');
        });
      });
    });
});
