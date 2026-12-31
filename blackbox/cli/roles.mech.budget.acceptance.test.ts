import { given, then, useBeforeAll, when } from 'test-fns';

import { genTestRepoOfMechs } from '@/blackbox/.test/infra/genTestRepoOfMechs';

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

jest.setTimeout(180_000);

/** each process alive whose command has that word in it */
const getAllPidsThatSay = (word: string): string[] =>
  readdirSync('/proc').filter((pid) => {
    if (!/^\d+$/.test(pid)) return false;
    try {
      return readFileSync(`/proc/${pid}/cmdline`, 'utf8').includes(word);
    } catch {
      // it ended between the two reads
      return false;
    }
  });

/**
 * .what = a person calls skills under budgets, one kind of breach after another
 */
describe('roles.mech.budget.acceptance', () => {
  given('[case1] a role with a budget for each of its skills', () => {
    const repo = useBeforeAll(async () =>
      genTestRepoOfMechs({
        slug: 'mech-budget',
        skills: {
          'say.hello': 'echo "hello ${@: -2:1}"\nexit "${@: -1}"',
          'nap.unnamed': 'exec -a nap-unnamed-77 sleep 60',
          'nap.long': 'echo afloat\nexec -a nap-long-77 sleep 60',
          'burn.cpu': 'while :; do :; done',
          'eat.ram': 'head -c 400M /dev/zero | tail > /dev/null',
          'fork.many':
            'for i in {1..40}; do sleep 60 & done\nwait',
          'fill.disk': [
            'dir="$(dirname "$0")"',
            'head -c 4M /dev/zero > "$TMPDIR/wax" || exit 9',
          ].join('\n'),
          'leave.child':
            "setsid bash -c 'exec -a left-child-77 sleep 60' > /dev/null 2>&1 < /dev/null &\necho done",
          'nap.short': 'sleep 2',
        },
        mech: [
          'budget: { per: { default: { time: { wall: PT2S } } } }',
          'skills:',
          '  say.hello: { budget: { time: { wall: PT30S } } }',
          '  nap.long: { budget: { time: { wall: PT1S } } }',
          '  burn.cpu: { budget: { time: { wall: PT30S, cpu: PT1S } } }',
          "  eat.ram: { budget: { time: { wall: PT30S }, iron: { ram: { size: 'MiB 64' } } } }",
          "  fork.many: { budget: { time: { wall: PT30S }, proc: { depth: 'TASK 16' } } }",
          "  fill.disk: { budget: { time: { wall: PT30S }, iron: { disk: { size: 'MiB 1' } } } }",
          '  leave.child: { budget: { time: { wall: PT30S } } }',
          "  nap.short: { budget: { time: { wall: PT30S }, proc: { width: 'TASK 1' } } }",
        ],
      }),
    );
    afterAll(() => repo.teardown());

    when('[t0] a skill stays within its budget', () => {
      then('it is as with no budget: its words and its exit', async () => {
        const said = await repo.rhx(['say.hello', 'kai', '7']);
        expect(said.stdout).toContain('hello kai\n');
        expect(said.stderr).not.toContain('budget');
        expect(said.stderr).not.toContain('strike');
        expect(said.exit).toEqual(7);
      });
    });

    // each breach, one skill each, so no skill is at its third
    for (const [index, { skill, key, about }] of [
      { skill: 'nap.long', key: 'time.wall', about: 'sleeps on' },
      { skill: 'burn.cpu', key: 'time.cpu', about: 'burns cpu' },
      { skill: 'eat.ram', key: 'iron.ram.size', about: 'takes ram' },
      { skill: 'fork.many', key: 'proc.depth', about: 'forks on' },
      { skill: 'fill.disk', key: 'iron.disk.size', about: 'writes on' },
      {
        skill: 'nap.unnamed',
        key: 'time.wall',
        about: "is named nowhere, so its role's default binds, and sleeps on",
      },
    ].entries())
      when(`[t${index + 1}] a skill ${about}`, () => {
        const said = useBeforeAll(async () => repo.rhx([skill]));

        then('it is ended: 201, and struck once', () => {
          expect(said.stderr).toContain(key);
          expect(said.stderr).toContain('strike = 1 of 3');
          expect(said.exit).toEqual(201);
        });
        then('the message says what, whose limit, and what to do', () => {
          expect(repo.asPlain(said.stderr)).toMatchSnapshot();
        });
        then('its record has that key', () => {
          const [record, ...others] = repo
            .getAllRecords()
            .filter((one) => JSON.stringify(one).includes(`skill=${skill}"`));
          expect(others).toEqual([]);
          expect(record).toMatchObject({
            outcome: { how: 'cancelled', cause: key },
            strike: { key },
          });
        });
      });

    when('[t7] a skill leaves a process behind it', () => {
      const said = useBeforeAll(async () => repo.rhx(['leave.child']));

      then('that one is ended, and the skill is told and struck', () => {
        expect(said.stdout).toContain('done\n');
        expect(said.stderr).toContain('strike = 1 of 3');
        expect(getAllPidsThatSay('left-child-77')).toEqual([]);
        expect(repo.asPlain(said.stderr)).toMatchSnapshot();
      });
    });

    when('[t8] a skill of width one is called twice at once', () => {
      const both = useBeforeAll(async () => ({
        said: await Promise.all([
          repo.rhx(['nap.short']),
          repo.rhx(['nap.short']),
        ]),
      }));

      then('one runs, and the other is refused before it starts', () => {
        const exits = both.said.flatMap((one) => [one.exit]).sort();
        expect(exits).toEqual([0, 2]);
        const refused = both.said.find((one) => one.exit === 2);
        expect(refused?.stderr).toContain('proc.width');
        expect(repo.asPlain(refused?.stderr ?? '')).toMatchSnapshot();
      });
    });

    when('[t9] the repo writes a budget of its own, with no init', () => {
      then('it caps the very next call', async () => {
        repo.put('.agent/budget.mech.yml', [
          'budget: { time: { wall: PT1S } }',
        ]);
        const said = await repo.rhx(['nap.short']);
        expect(said.exit).toEqual(201);
        expect(said.stderr).toContain('PT1S');
        expect(repo.asPlain(said.stderr)).toMatchSnapshot();
      });
    });

    when('[t10] it is all over', () => {
      then('each call is on record once, and no process of one is alive', () => {
        const records = repo.getAllRecords();
        expect(
          records.filter((one) => one.kind === 'invocation'),
        ).toHaveLength(11);
        for (const word of ['nap-long-77', 'nap-unnamed-77', repo.gitroot])
          expect(getAllPidsThatSay(word)).toEqual([]);
      });
    });
  });

  given('[case2] a role that writes no budget', () => {
    const repo = useBeforeAll(async () =>
      genTestRepoOfMechs({
        slug: 'mech-budget-none',
        skills: {
          'leave.child':
            "setsid bash -c 'exec -a kept-child-78 sleep 20' > /dev/null 2>&1 < /dev/null &\necho done",
        },
        mech: ['skills: {}'],
      }),
    );
    afterAll(() => repo.teardown());

    when('[t0] its skill leaves a process behind', () => {
      then('naught is ended and naught is said; it is on record', async () => {
        const said = await repo.rhx(['leave.child']);
        expect(said.exit).toEqual(0);
        expect(said.stderr).toEqual('');
        expect(getAllPidsThatSay('kept-child-78')).toHaveLength(1);
        expect(repo.getAllRecords()).toMatchObject([
          { kind: 'invocation', outcome: { how: 'ended' }, strike: null },
        ]);
        expect(
          existsSync(join(repo.gitroot, '.agent/budget.mech.yml')),
        ).toEqual(false);
      });
    });
  });
});
