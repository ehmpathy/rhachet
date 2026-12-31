import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { genSampleMechGate } from '@src/.test/infra/genSampleMechGate';
import { asKeyrackDaemonPidPath } from '@src/domain.operations/keyrack/daemon/infra/asKeyrackDaemonPidPath';

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

jest.setTimeout(60_000);

/** a skill's own program, that wakes the daemon as `rhx keyrack unlock` does, and waits till it serves */
const WAKES = `
  const { spawnKeyrackDaemonBackground } = require(process.env.SVC);
  const { existsSync } = require('node:fs');
  spawnKeyrackDaemonBackground({ socketPath: process.env.SOCK });
  const wait = setInterval(() => existsSync(process.env.PIDFILE) && clearInterval(wait), 50);
`;

describe('mech.gate, and the keyrack daemon', () => {
  given('a skill with a budget, that wakes the daemon', () => {
    const scene = useBeforeAll(async () => {
      const gate = await genSampleMechGate({
        slug: 'gate-keyrack',
        files: {
          own: ['skills: { say.hello: { budget: { time: { wall: PT50S } } } }'],
        },
      });
      const socketPath = join(genTempDir({ slug: 'gate-keyrack-sock' }), 's');
      const pidPath = asKeyrackDaemonPidPath({ socketPath });
      const said = await gate.invoke({
        does: `cd '${process.cwd()}' && '${process.execPath}' -r tsx/cjs -e "$WAKES"`,
        env: {
          WAKES,
          SOCK: socketPath,
          PIDFILE: pidPath,
          SVC: join(__dirname, '../../../keyrack/daemon/svc'),
        },
      });
      const pid = Number(readFileSync(pidPath, 'utf8'));
      return { gate, said, pid };
    });
    afterAll(() => {
      process.kill(scene.pid, 'SIGTERM');
      scene.gate.teardown();
    });

    when('[t0] the skill is over', () => {
      then('the daemon serves on, in a node of its own', () => {
        expect(readFileSync(`/proc/${scene.pid}/cgroup`, 'utf8')).toMatch(
          /\/rhachet\.keyrack\n$/,
        );
      });
      then('the skill is not at fault for it: naught was left alive', () => {
        expect(scene.said).toMatchObject({ exit: 0, say: '' });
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
