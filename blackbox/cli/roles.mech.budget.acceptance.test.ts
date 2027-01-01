import { given, then, useBeforeAll, when } from 'test-fns';

import { asShellLinesOfDetached } from '@/blackbox/.test/assets/asShellLinesOfDetached';
import { genTestRepoOfMechs } from '@/blackbox/.test/infra/genTestRepoOfMechs';
import { genTestTerminal } from '@/blackbox/.test/infra/genTestTerminal';
import { getUntilSoWithin } from '@/blackbox/.test/infra/getUntilSoWithin';

import { spawnSync } from 'node:child_process';
import {
  closeSync,
  existsSync,
  openSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeSync,
} from 'node:fs';
import { join } from 'node:path';

jest.setTimeout(180_000);

/** the length of each long run of x in a text: a word is whole when it is one run of the whole length, and not two */
const getAllLengthsOfXRuns = (text: string): number[] =>
  Array.from(text.match(/x{64,}/g) ?? [], (run) => run.length);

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
          'leave.child': [
            ...asShellLinesOfDetached({ name: 'left-child-77', seconds: 60 }),
            'echo done',
          ].join('\n'),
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
        expect(refused?.stderr).toMatch(
          /skill=nap\.short · call · alive since \d{4}-/,
        );
        expect(repo.asPlain(refused?.stderr ?? '')).toMatchSnapshot();
      });
    });

    when('[t9] the repo writes a budget of its own, with no init', () => {
      then('it limits the very next call', async () => {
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
          'leave.child': [
            ...asShellLinesOfDetached({ name: 'kept-child-78', seconds: 20 }),
            'echo done',
          ].join('\n'),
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

  given('[case3] a person at a terminal', () => {
    const scene = useBeforeAll(async () => {
      const repo = genTestRepoOfMechs({
        slug: 'mech-budget-keys',
        skills: {
          'nap.work':
            "bash -c 'exec -a nap-work-79 sleep 60' &\necho at work\nwait",
          'count.waves':
            'echo at work\nfor n in 1 2 3 4 5; do sleep 0.2; done\necho all counted',
        },
        mech: [
          'skills:',
          '  nap.work: { budget: { time: { wall: PT1M } } }',
          '  count.waves: { budget: { time: { wall: PT3S } } }',
        ],
      });
      const terminals = {
        one: await genTestTerminal({ cwd: repo.gitroot, env: repo.env }),
        two: await genTestTerminal({ cwd: repo.gitroot, env: repo.env }),
      };
      return { repo, terminals };
    });
    afterAll(() => {
      scene.terminals.one.end();
      scene.terminals.two.end();
      scene.repo.teardown();
    });
    const getAllRunsOf = (skill: string): Record<string, unknown>[] =>
      scene.repo
        .getAllRecords()
        .filter((one) => JSON.stringify(one).includes(`skill=${skill}"`));

    when('[t0] ctrl-c is pressed', () => {
      then('all of it ends, the prompt is back, and no one is struck', async () => {
        const terminal = scene.terminals.one;
        terminal.type('./node_modules/.bin/rhx nap.work');
        await terminal.untilShown('at work');

        // the skill's words may be there an instant before its child has its own name
        await getUntilSoWithin(
          () => getAllPidsThatSay('nap-work-79').length > 0,
        );
        terminal.press('ctrl-c');
        terminal.type('echo "it said $?"');
        await terminal.untilShown('it said 130');
        await getUntilSoWithin(() => getAllRunsOf('nap.work').length === 1);
        expect(getAllRunsOf('nap.work')).toMatchObject([
          {
            outcome: { how: 'cancelled', cause: 'interrupted' },
            strike: null,
          },
        ]);
        expect(getAllPidsThatSay('nap-work-79')).toEqual([]);
        expect(terminal.getShown()).not.toContain('strike');
      });
    });

    when('[t1] ctrl-z puts one aside for longer than its wall', () => {
      then('that time is not its own, and `fg` has it end well', async () => {
        const terminal = scene.terminals.two;
        terminal.type('./node_modules/.bin/rhx count.waves');
        await terminal.untilShown('at work');
        terminal.press('ctrl-z');
        await terminal.untilShown('Stopped');
        await new Promise((done) => setTimeout(done, 3500));
        expect(getAllRunsOf('count.waves')).toEqual([]);
        terminal.type('fg');
        await terminal.untilShown('all counted');
        terminal.type('echo "it said $?"');
        await terminal.untilShown('it said 0');
        await getUntilSoWithin(() => getAllRunsOf('count.waves').length === 1);
        expect(getAllRunsOf('count.waves')).toMatchObject([
          { outcome: { how: 'ended', exit: 0 }, strike: null },
        ]);
      });
    });
  });

  given('[case4] skills with a rate', () => {
    const repo = useBeforeAll(async () =>
      genTestRepoOfMechs({
        slug: 'mech-budget-rates',
        skills: {
          'burn.some':
            'until=$((SECONDS + 2))\nwhile ((SECONDS < until)); do :; done\necho burned',
          'write.some':
            'dd if=/dev/zero of="$RHACHET_MECH_DIR/wax" bs=64k count=128 status=none && echo written',
        },
        mech: [
          'skills:',
          "  burn.some: { budget: { iron: { cpu: { rate: 'CORE 0.25' } } } }",
          "  write.some: { budget: { iron: { disk: { rate: 'MiB/s 10' } } } }",
        ],
      }),
    );
    afterAll(() => repo.teardown());

    for (const [index, { skill, key, says }] of (
      [
        { skill: 'burn.some', key: 'iron.cpu.rate', says: 'burned' },
        { skill: 'write.some', key: 'iron.disk.rate', says: 'written' },
      ] as const
    ).entries())
      when(`[t${index}] one would go past its ${key}`, () => {
        then('it is slowed, does all its work, and is not struck', async () => {
          const said = await repo.rhx([skill]);
          expect(said).toMatchObject({ exit: 0, stderr: '' });
          expect(said.stdout).toContain(`${says}\n`);
          expect(repo.getAllRecords().at(-1)).toMatchObject({
            outcome: { how: 'ended', exit: 0 },
            strike: null,
            report: { slowed: { byBudget: { [key]: expect.any(String) } } },
          });
        });
      });

    when('[t2] a person asks what one costs', () => {
      then('it says how long it was slowed', async () => {
        const said = await repo.rhx([
          ...['roles', 'mech', 'statistics', '--by', 'skill'],
        ]);
        expect(said.exit).toEqual(0);
        expect(said.stdout).toContain('slowed');
      });
    });
  });

  given('[case5] a role with room for one at a time', () => {
    const repo = useBeforeAll(async () =>
      genTestRepoOfMechs({
        slug: 'mech-budget-role-full',
        skills: {
          'nap.till.go':
            'touch up\nwhile [ ! -e go ]; do sleep 0.05; done\necho rested',
          'say.hello': 'echo hello',
        },
        mech: ["budget: { sum: { proc: { width: 'TASK 1' } } }"],
      }),
    );
    afterAll(() => repo.teardown());

    when('[t0] one of its skills is at work, and another is called', () => {
      const said = useBeforeAll(async () => {
        const first = repo.rhx(['nap.till.go']);
        await getUntilSoWithin(() => existsSync(join(repo.gitroot, 'up')));
        const second = await repo.rhx(['say.hello']);

        // the command that the refusal names, run as its reader would
        const fills = await repo.rhx([
          ...['roles', 'mech', 'statistics', '--by', 'skill'],
        ]);
        repo.put('go', []);
        return { second, fills, first: await first };
      });

      then('the other is refused, and is not blamed for it', () => {
        expect(said.second.exit).toEqual(2);
        expect(said.second.stdout).not.toMatch(/^hello$/m);
        expect(said.second.stderr).not.toContain('strike = 1');
        expect(repo.asPlain(said.second.stderr)).toMatchSnapshot();
        expect(said.first).toMatchObject({ exit: 0 });
        const refused = repo
          .getAllRecords()
          .filter((one) => JSON.stringify(one).includes('skill=say.hello"'));
        expect(refused).toMatchObject([
          { outcome: { how: 'refused', cause: 'role-full' }, strike: null },
        ]);
      });
      then('the refusal names who has the room, and since when', () => {
        expect(said.second.stderr).toMatch(
          /one has that room\n.*skill=nap\.till\.go · call · alive since \d{4}-/,
        );
      });
      then('the command it names shows who fills it, on no record yet', () => {
        expect(said.second.stderr).toContain(
          'rhx roles mech statistics --by skill',
        );
        expect(said.fills.exit).toEqual(0);
        expect(said.fills.stdout).toMatch(
          /alive now.*\n.*skill=nap\.till\.go · call · alive since \d{4}-/,
        );
      });
      then('once the first is over, it runs', async () => {
        expect((await repo.rhx(['say.hello'])).exit).toEqual(0);
      });
    });
  });

  given('[case6] skills in a disk fence', () => {
    const scene = useBeforeAll(async () => {
      const repo = genTestRepoOfMechs({
        slug: 'mech-budget-fence',
        skills: {
          'say.hello': 'echo "hello ${@: -2:1}"\nexit "${@: -1}"',
          'print.much': 'head -c 1M /dev/zero | tr "\\0" x',
          'guard.reef':
            'grep -q swim && { echo "no swim today" >&2; exit 2; }\nexit 0',
          'ask.peer': './node_modules/.bin/rhx say.hello kai 7',
          'ask.next.door':
            'cd "$(cat next.door)" || exit 9\n./node_modules/.bin/rhx "${@: -1}" 2>&1\necho "it said $?"',
          'wax.board': [
            'fill() { dd if=/dev/zero of="$RHACHET_MECH_DIR/$1" bs=64k count=$(($2 * 16)) status=none; }',
            'case "$*" in *for-hook*) fill hook 1; echo hooked; exit 0 ;; esac',
            'fill hand 2 && touch "$RHACHET_MECH_DIR/up"',
            'while [ ! -e go ]; do sleep 0.05; done',
            'fill more 1 && echo waxed',
          ].join('\n'),
        },
        mech: [
          'skills:',
          "  print.much: { budget: { iron: { disk: { size: 'B 0' } } } }",
          "  guard.reef: { budget: { iron: { disk: { size: 'B 0' } } } }",
          "  ask.peer: { budget: { iron: { disk: { size: 'B 0' } } } }",
          "  ask.next.door: { budget: { iron: { disk: { size: 'MiB 1' } } } }",
          "  wax.board: { budget: { iron: { disk: { size: 'MiB 9' } } } }",
          'triggs:',
          '  hook:',
          '    - source: hook://brain.onTool',
          '      filter: { what: Bash, when: before }',
          '      invoke: rhx guard.reef',
          '    - source: hook://brain.onBoot',
          '      filter: null',
          '      invoke: rhx print.much',
          '    - source: hook://brain.onStop',
          '      filter: null',
          '      invoke: rhx wax.board for-hook',
        ],
      });
      repo.put('.agent/budget.mech.yml', [
        'triggs:',
        '  hook:',
        '    - source: hook://brain.onStop',
        "      budget: { iron: { disk: { size: 'MiB 1' } } }",
      ]);
      const nextDoor = genTestRepoOfMechs({
        slug: 'mech-budget-next-door',
        skills: {
          'nap.long': 'echo afloat\nexec -a nap-door-79 sleep 60',
          'mark.sand':
            'echo a > mark || echo denied\necho b > "$RHACHET_MECH_DIR/b" && echo written',
        },
        mech: [
          'skills:',
          '  nap.long: { budget: { time: { wall: PT1S } } }',
          '  mark.sand: { budget: { time: { wall: PT30S } } }',
        ],
        home: repo.home,
      });
      repo.put('next.door', [nextDoor.gitroot]);
      expect((await repo.rhx(['init'])).exit).toEqual(0);
      return { repo, nextDoor };
    });
    afterAll(() => {
      scene.repo.teardown();
      scene.nextDoor.teardown();
    });

    when("[t0] one at 'B 0' prints a lot, into a file", () => {
      then('its words are whole', () => {
        const { status } = spawnSync(
          'bash',
          ['-c', './node_modules/.bin/rhx print.much > out.txt'],
          { cwd: scene.repo.gitroot, env: scene.repo.env },
        );
        expect(status).toEqual(0);
        expect(getAllLengthsOfXRuns(scene.repo.read('out.txt'))).toEqual([
          1048576,
        ]);
      });
      then('they are whole by a pipe too, though its reader is slow', () => {
        // `rhx` prints a line of its own first, and leaves the pipe so that a write to a full one fails
        const { status, stdout } = spawnSync(
          'bash',
          [
            '-c',
            'set -o pipefail; ./node_modules/.bin/rhx print.much | { sleep 1; cat; }',
          ],
          {
            cwd: scene.repo.gitroot,
            env: scene.repo.env,
            maxBuffer: 4 * 1024 * 1024,
          },
        );
        expect(status).toEqual(0);
        expect(getAllLengthsOfXRuns(stdout.toString('utf8'))).toEqual([
          1048576,
        ]);
      });
    });

    when("[t1] one at 'B 0' calls `rhx` itself", () => {
      then('what it calls runs, with its words and its exit', async () => {
        const said = await scene.repo.rhx(['ask.peer']);
        expect(said.stdout).toContain('hello kai\n');
        expect(said.stderr).not.toContain('budget');
        expect(said.exit).toEqual(7);
      });
    });

    when("[t2] a guard at 'B 0' judges", () => {
      then('it denies with its reason, and allows the rest', async () => {
        const denied = await scene.repo.fire('PreToolUse', {
          tool_input: { command: 'swim' },
        });
        expect(denied.exit).toEqual(2);
        expect(denied.stderr).toContain('no swim today');
        const allowed = await scene.repo.fire('PreToolUse');
        expect(allowed).toMatchObject({ exit: 0, stderr: '' });
      });
    });

    when("[t3] a boot hook at 'B 0' has a file for its words", () => {
      then('they are whole', async () => {
        const said = await scene.repo.fire('SessionStart', {
          source: 'startup',
        });
        expect(said.exit).toEqual(0);
        expect(getAllLengthsOfXRuns(said.stdout)).toEqual([1048576]);
      });
    });

    when('[t4] one called by hand and by a hook has a limit for each', () => {
      const said = useBeforeAll(async () => {
        const byHand = scene.repo.rhx(['wax.board']);
        const up = join(
          scene.repo.gitroot,
          '.agent/.cache/repo=.this/role=any/skill=wax.board/up',
        );
        await getUntilSoWithin(() => existsSync(up));
        const stop = await scene.repo.fire('Stop');
        scene.repo.put('go', []);
        return { stop, byHand: await byHand };
      });

      then('the hook is ended at the lower, and struck', () => {
        const runs = scene.repo
          .getAllRecords()
          .filter(
            (one) =>
              JSON.stringify(one).includes('skill=wax.board"') &&
              JSON.stringify(one).includes('hook://brain.onStop'),
          );
        expect(runs).toMatchObject([
          {
            outcome: { how: 'cancelled', cause: 'iron.disk.size' },
            strike: { key: 'iron.disk.size' },
          },
        ]);
        expect(said.stop.stdout + said.stop.stderr).not.toContain('hooked');
      });
      then('the one by hand writes on in the same dir, to its end', () => {
        expect(said.byHand).toMatchObject({ exit: 0, stderr: '' });
        expect(said.byHand.stdout).toContain('waxed\n');
      });
    });

    when('[t5] one calls a skill of another worktree', () => {
      then('that one is ended by its own budget, and the caller goes on', async () => {
        const said = await scene.repo.rhx(['ask.next.door', 'nap.long']);
        expect(said.exit).toEqual(0);
        expect(said.stdout).toContain('afloat\n');
        expect(said.stdout).toContain('it said 201\n');
        expect(said.stdout).toContain('time.wall PT1S');
        expect(getAllPidsThatSay('nap-door-79')).toEqual([]);
        const runs = scene.repo
          .getAllRecords()
          .filter((one) => JSON.stringify(one).includes('skill=nap.long"'));
        expect(runs).toMatchObject([{ strike: { key: 'time.wall' } }]);
      });
      then("it may write in its caller's dir alone", async () => {
        const said = await scene.repo.rhx(['ask.next.door', 'mark.sand']);
        expect(said.stdout).toContain('denied\nwritten\nit said 0\n');
        expect(scene.nextDoor.read('mark')).toEqual('');
        expect(
          scene.repo.read(
            '.agent/.cache/repo=.this/role=any/skill=ask.next.door/b',
          ),
        ).toEqual('b\n');
      });
    });
  });

  given('[case7] a repo, and then a role, with a limit on all its ram', () => {
    const SUM = "budget: { sum: { iron: { ram: { size: 'MiB 64' } } } }";

    // each ends by itself within a minute, whatever comes of its test
    const TILL_GO =
      'for _ in {1..1200}; do [ -e go ] && break; sleep 0.05; done';
    const repo = useBeforeAll(async () =>
      genTestRepoOfMechs({
        slug: 'mech-budget-sums',
        skills: {
          // by `exec`: a bash left above it would at times say `Killed` in words of its own. and it is one process, beside one that
          // asks for no ram: whoever asks for some as the kernel takes back the first one's may be ended too
          'eat.ram': 'ulimit -v 800000; exec tail /dev/zero > /dev/null',
          'nap.till.go':
            'mkfifo tide && exec 3<> tide && touch up\nread -r -t 60 _ <&3\necho rested',
          'soak.board': `{ head -c 22M /dev/zero; touch "full.$$";${TILL_GO}; } | tail -c 22M > /dev/null\necho soaked`,
        },
        mech: ['skills: {}'],
      }),
    );
    afterAll(() => repo.teardown());
    const clear = (path: string): void =>
      rmSync(join(repo.gitroot, path), { force: true });
    const getAllRunsOf = (skill: string): Record<string, unknown>[] =>
      repo
        .getAllRecords()
        .filter((one) => JSON.stringify(one).includes(`skill=${skill}"`));

    /** with peers beside it, what one of them had is another figure each time */
    const asPlainOfSum = (text: string): string =>
      repo
        .asPlain(text)
        .replace(/this invocation had [KMG]iB [\d.]+/g, 'this invocation had <size>');

    for (const [index, { whose, cause, ofRepo, ofRole }] of [
      {
        ...{ whose: "its repo's", cause: 'repo-spent' },
        ...{ ofRepo: SUM, ofRole: 'skills: {}' },
      },
      {
        ...{ whose: "its role's", cause: 'role-spent' },
        ...{ ofRepo: null, ofRole: SUM },
      },
    ].entries())
      when(`[t${index}] a skill uses up ${whose}, beside a small one`, () => {
        const said = useBeforeAll(async () => {
          const BUDGET = '.agent/budget.mech.yml';
          for (const path of [BUDGET, 'up', 'tide']) clear(path);
          if (ofRepo) repo.put(BUDGET, [ofRepo]);
          repo.putMech([ofRole]);
          const small = repo.rhx(['nap.till.go']);
          await getUntilSoWithin(() => existsSync(join(repo.gitroot, 'up')));
          const big = await repo.rhx(['eat.ram']);

          // open both ways, so that this waits for no reader, where the small one is gone
          const tide = openSync(join(repo.gitroot, 'tide'), 'r+');
          writeSync(tide, '\n');
          const ended = await small;
          closeSync(tide);
          return { big, small: ended };
        });

        then('it is ended, and told whose limit it was', () => {
          expect(said.big.exit).toEqual(201);
          expect(getAllRunsOf('eat.ram').at(-1)).toMatchObject({
            outcome: { how: 'cancelled', cause, spentBy: 'self' },
            strike: null,
          });
          expect(asPlainOfSum(said.big.stderr)).toMatchSnapshot();
        });
        then('the small one was alive all along, and ends well', () => {
          expect(said.small).toMatchObject({ exit: 0, stderr: '' });
          expect(said.small.stdout).toContain('rested\n');
          expect(getAllRunsOf('nap.till.go').at(-1)).toMatchObject({
            outcome: { how: 'ended', exit: 0 },
            strike: null,
          });
        });
      });

    when("[t2] three fill up their role's together, each with a third", () => {
      const said = useBeforeAll(async () => {
        clear('go');

        // two are full before the third begins. the kernel ends one of them, and at times a second, where the first one's ram is not
        // free yet as the third asks for more
        const two = [repo.rhx(['soak.board']), repo.rhx(['soak.board'])];
        await getUntilSoWithin(
          () =>
            readdirSync(repo.gitroot).filter((name) => name.startsWith('full.'))
              .length === 2,
        );
        const all = [...two, repo.rhx(['soak.board'])];
        const first = await Promise.race(all);
        repo.put('go', []);
        return { first, all: await Promise.all(all) };
      });

      then('one is ended, and told that it was not at fault', () => {
        expect(said.first.exit).toEqual(201);
        expect(said.first.stderr).toContain('this skill was not at fault');
        expect(said.first.stderr).toMatch(
          /(one has|2 have) that room.*\n.*skill=soak\.board · call · alive since \d{4}-/,
        );
        expect(
          asPlainOfSum(said.first.stderr).replace(
            /(one has|2 have) that room.*\n( {3}│ {2}.*\n)+/,
            '<who has that room>\n',
          ),
        ).toMatchSnapshot();
      });
      then('the rest go on, and end well', () => {
        const exits = said.all.flatMap((one) => [one.exit]).sort();
        expect([
          [0, 0, 201],
          [0, 201, 201],
        ]).toContainEqual(exits);
        for (const one of said.all.filter(({ exit }) => exit === 0)) {
          expect(one.stdout).toContain('soaked\n');
          expect(one.stderr).toEqual('');
        }
      });
      then('no one is struck for it', () => {
        const runs = getAllRunsOf('soak.board');
        expect(runs).toMatchObject([1, 2, 3].flatMap(() => [{ strike: null }]));
        expect(
          runs.filter((one) => JSON.stringify(one).includes('"cancelled"')),
        ).toMatchObject(
          said.all
            .filter(({ exit }) => exit === 201)
            .flatMap(() => [
              { outcome: { cause: 'role-spent', spentBy: 'peers' } },
            ]),
        );
      });
    });
  });
});
