import { ConstraintError } from 'helpful-errors';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { getOneCgroupDelegated } from '@src/infra/cgroup/getOneCgroupDelegated';

import { endClonesBakedIn } from '@/blackbox/.test/infra/endClonesBakedIn';
import {
  setupEnrollFixture,
  setupRichStubBrainPath,
} from '@/blackbox/.test/infra/enrollCloneHarness';
import {
  asSnapshotSafe,
  invokeRhachetCliBinary,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';

import {
  chmodSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

jest.setTimeout(120_000);

const RHX = join(__dirname, '../../bin/rhx');

/** the env of each process in the node that such clones are in, where this person may read it */
const getAllEnvsOfClones = (): string[] => {
  const { root } = getOneCgroupDelegated({ pid: process.pid });
  if (root === null)
    throw new ConstraintError('this test needs a user manager', {
      hint: 'run it where `systemctl --user` answers: loginctl enable-linger',
    });
  return readFileSync(join(root, 'rhachet.clones', 'cgroup.procs'), 'utf8')
    .split('\n')
    .flatMap((pid) => {
      if (pid === '') return [];
      try {
        return [readFileSync(`/proc/${pid}/environ`, 'utf8')];
      } catch {
        // it ended between the two reads
        return [];
      }
    });
};

/**
 * .what = a clone that a skill enrolls outlives that skill (F191)
 * .why = whatever a skill leaves alive is ended with it, and a crew is what it was called for
 */
/**
 * .note = integration grain, as a stub brain-cli stands in for the real one: the clone it enrolls boots no real
 *   brain, and the suite names that a clone outlasts its skill, which no brain is needed to prove
 */
describe('rhx enroll, from inside a skill (integration)', () => {
  given('[case1] a skill with a budget, that enrolls a clone', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'enroll-from-skill', git: true });
      setupEnrollFixture({ dir });
      const home = genTempDir({ slug: 'enroll-from-skill-home' });
      const role = join(dir, '.agent/repo=.this/role=any');
      mkdirSync(join(role, 'skills'), { recursive: true });
      const skill = join(role, 'skills/crew.up.sh');
      writeFileSync(
        skill,
        `#!/usr/bin/env bash\nset -e\n'${RHX}' enroll claude --async --output json\necho up\n`,
      );
      chmodSync(skill, 0o755);
      writeFileSync(
        join(role, 'mech.yml'),
        'skills: { crew.up: { budget: { time: { wall: PT1M } } } }\n',
      );
      const env = { PATH: setupRichStubBrainPath({ dir }), HOME: home };
      const compiled = invokeRhachetCliBinary({
        args: ['mech', 'compile'],
        cwd: dir,
        env,
      });
      const ran = invokeRhachetCliBinary({
        args: ['run', '--skill', 'crew.up'],
        cwd: dir,
        env,
      });
      const [, serial = ''] = /"serial":"([0-9a-f-]{36})"/.exec(ran.stdout) ?? [];
      return { dir, env, home, compiled, ran, serial };
    });
    afterAll(() => endClonesBakedIn({ repoDir: scene.dir, env: scene.env }));

    when('[t0] the skill is over', () => {
      then('it ended by itself, with not a word of what it left', () => {
        expect(scene.compiled.status).toEqual(0);
        expect(scene.ran.status).toEqual(0);
        expect(scene.ran.stdout).toContain('\nup\n');
        expect(scene.ran.stderr).not.toContain('left a process alive');
        expect(scene.serial).not.toEqual('');
        expect(asSnapshotSafe(scene.ran.stdout)).toMatchSnapshot();
        expect(asSnapshotSafe(scene.ran.stderr)).toMatchSnapshot();
      });
      then('it is on record as watched, with no strike', () => {
        const ledger = join(scene.home, '.rhachet/ledger');
        const records = readdirSync(ledger)
          .flatMap((name) => readFileSync(join(ledger, name), 'utf8').split('\n'))
          .filter((line) => line.includes('skill=crew.up"'))
          .flatMap((line) => [JSON.parse(line)]);
        expect(records).toMatchObject([
          {
            kind: 'invocation',
            outcome: { watch: 'watched', how: 'ended', exit: 0 },
            strike: null,
          },
        ]);
      });
      then('the clone answers still', () => {
        const said = invokeRhachetCliBinary({
          args: ['clone', 'say', `@:${scene.serial}`, '--what', 'poke 7'],
          cwd: scene.dir,
          env: scene.env,
        });
        expect(said.status).toEqual(0);
      });
      then('its brain was told naught of that invocation', () => {
        const [env = '', ...others] = getAllEnvsOfClones().filter((one) =>
          one.includes(`RHACHET_CLONE_SERIAL=${scene.serial}`),
        );
        expect(others).toEqual([]);
        expect(env).toContain('.stub-bin');
        expect(env).not.toContain('RHACHET_MECH_');
        expect(env).not.toContain('mech.refuse');
      });
    });
  });
});
