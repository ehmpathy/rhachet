import { given, then, useBeforeAll, when } from 'test-fns';

import { genTestRepoOfMechs } from '@/blackbox/.test/infra/genTestRepoOfMechs';

import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

jest.setTimeout(240_000);

/** the payload of one bash call */
const asBashCall = (command: string) => ({
  tool_name: 'Bash',
  tool_input: { command },
});

/**
 * .what = guards and a stop hook, declared under `triggs` in `mech.yml` and installed by `rhx init`, as claude
 *   would fire them
 */
describe('hooks.dispatch.mech.acceptance', () => {
  given('[case1] a guard that denies, one that may hang, and a stop hook', () => {
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'mech-hooks',
        skills: {
          'guard.tide':
            'grep -q "swim --at night" && { echo "the tide is out" >&2; exit 2; }\nexit 0',
          'guard.reef': '[ -f .rough ] && sleep 60\nexit 0',
          'note.stop': 'echo "note.stop ran"',
        },
        mech: [
          'skills:',
          "  guard.tide: { budget: { time: { wall: PT20S }, proc: { width: 'TASK 2' } } }",
          '  guard.reef: { budget: { time: { wall: PT2S } } }',
          'triggs:',
          '  hook:',
          '    - source: hook://brain.onTool',
          '      filter: { what: Bash, when: before }',
          '      invoke: rhx guard.tide',
          '    - source: hook://brain.onTool',
          '      filter: { what: Bash, when: before }',
          '      invoke: rhx guard.reef',
          '    - source: hook://brain.onStop',
          '      filter: null',
          '      invoke: rhx note.stop',
        ],
      });
      const init = await made.rhx(['init', '--hooks']);
      return { ...made, init };
    });
    afterAll(() => repo.teardown());
    const setRough = (): void =>
      writeFileSync(join(repo.gitroot, '.rough'), '');
    const setCalm = (): void =>
      rmSync(join(repo.gitroot, '.rough'), { force: true });

    when('[t0] `rhx init --hooks` is run', () => {
      then('it exits 0, and `rhx get` lists what runs on that event', async () => {
        expect(repo.init.exit).toEqual(0);
        const said = await repo.rhx(['get', 'hook://brain.onTool']);
        expect(said.exit).toEqual(0);
        expect(said.stdout).toContain('guard.tide');
        expect(said.stdout).toContain('guard.reef');
        expect(said.stdout).not.toContain('note.stop');
        expect(repo.asPlain(said.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] both guards are within budget', () => {
      then('a call they allow passes', async () => {
        const said = await repo.fire('PreToolUse', asBashCall('pwd'));
        expect(said.exit).toEqual(0);
        expect(said.stderr).not.toContain('strike');
      });
      then('a call that one denies is denied, in its own words', async () => {
        const said = await repo.fire(
          'PreToolUse',
          asBashCall('swim --at night'),
        );
        expect(said.exit).toEqual(2);
        expect(said.stderr).toContain('the tide is out');
        expect(said.stderr).not.toContain('strike');
      });
    });

    when('[t2] seven calls come at once, on a width of two', () => {
      then('each is judged, and none is struck', async () => {
        const all = await Promise.all(
          Array.from({ length: 7 }, (_, index) =>
            repo.fire(
              'PreToolUse',
              asBashCall(index % 2 ? 'swim --at night' : 'pwd'),
            ),
          ),
        );
        expect(all.flatMap((said) => [said.exit])).toEqual([
          0, 2, 0, 2, 0, 2, 0,
        ]);
        expect(
          repo.getAllRecords().filter((one) => one.strike !== null),
        ).toEqual([]);
      });
    });

    when('[t3] one guard hangs, three times', () => {
      const said = useBeforeAll(async () => {
        setRough();
        return {
          first: await repo.fire('PreToolUse', asBashCall('swim --at night')),
          second: await repo.fire('PreToolUse', asBashCall('pwd')),
          third: await repo.fire('PreToolUse', asBashCall('pwd')),
        };
      });

      then('each call is denied, since no guard judged it', () => {
        for (const one of [said.first, said.second, said.third])
          expect(one.exit).toEqual(2);
      });
      then("the first still has its peer's denial", () => {
        expect(said.first.stderr).toContain('the tide is out');
        expect(said.first.stderr).toContain('strike = 1 of 3');
      });
      then('the third says it is quarantined', () => {
        expect(said.third.stderr).toContain('strike = 3 of 3');
        expect(said.third.stderr).toContain('and is now quarantined');
        expect(repo.asPlain(said.third.stderr)).toMatchSnapshot();
      });
    });

    when('[t4] it is quarantined', () => {
      const said = useBeforeAll(async () => {
        setCalm();
        const denied = await repo.fire('PreToolUse', asBashCall('pwd'));
        const [command = ''] =
          /rhx roles mech quarantine del .*--mode apply/.exec(denied.stderr) ??
          [];
        return {
          denied,
          command,
          passed: await repo.fire('PreToolUse', asBashCall(command)),
        };
      });

      then('a call is denied, with the command that lifts it', () => {
        expect(said.denied.exit).toEqual(2);
        expect(said.command).toContain('guard.reef');
        expect(repo.asPlain(said.denied.stderr)).toMatchSnapshot();
      });
      then('that very command passes', () => {
        expect(said.passed.exit).toEqual(0);
      });
      then('once it is run, both guards judge again', async () => {
        const [, ...args] = said.command.split(' ');
        const lift = await repo.rhx(args);
        expect(lift.exit).toEqual(0);
        const allowed = await repo.fire('PreToolUse', asBashCall('pwd'));
        expect(allowed.exit).toEqual(0);
        const denied = await repo.fire(
          'PreToolUse',
          asBashCall('swim --at night'),
        );
        expect(denied.exit).toEqual(2);
      });
    });

    when('[t5] a turn stops', () => {
      then('its hook runs, and says its word', async () => {
        const said = await repo.fire('Stop');
        expect(said.exit).toEqual(0);
        expect(said.stdout).toContain('note.stop ran');
      });
    });

    when('[t6] the repo caps that event, with no init', () => {
      then('it caps the hook, and not the same skill by hand', async () => {
        repo.put('.agent/budget.mech.yml', [
          'triggs:',
          '  hook:',
          '    - source: hook://brain.onTool',
          '      budget: { time: { wall: PT1S } }',
        ]);
        repo.putSkill('guard.reef', '[ -f .rough ] && sleep 1.4\nexit 0');
        setRough();
        const fired = await repo.fire('PreToolUse', asBashCall('pwd'));
        expect(fired.exit).toEqual(2);
        expect(fired.stderr).toContain('PT1S');
        const byHand = await repo.rhx(['guard.reef']);
        expect(byHand.exit).toEqual(0);
        expect(byHand.stderr).not.toContain('strike');
      });
    });
  });
});
