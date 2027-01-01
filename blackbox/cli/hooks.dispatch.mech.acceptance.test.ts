import { given, then, useBeforeAll, when } from 'test-fns';

import {
  type CliSaid,
  genTestRepoOfMechs,
} from '@/blackbox/.test/infra/genTestRepoOfMechs';
import { genTestRolePackage } from '@/blackbox/.test/infra/genTestRolePackage';
import { getUntilSoWithin } from '@/blackbox/.test/infra/getUntilSoWithin';
import { setActorsYml } from '@/blackbox/.test/infra/setActorsYml';

import {
  existsSync,
  mkdirSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

jest.setTimeout(240_000);

const ROLE = '.agent/repo=.this/role=any';
const CREW = '.agent/repo=.this/role=crew';

/** the one role package here, and its role's skills once it is linked */
const PACKAGE = 'rhachet-roles-surfschool';
const SKILLS = '.agent/repo=surfschool/role=surfer/skills';

/** what a build writes of that role: by hand, since this release's refuses a role with no budget, or with a fault */
const MANIFEST = [
  'slug: surfschool',
  'readme: readme.md',
  'roles:',
  '  - slug: surfer',
  '    readme: roles/surfer/readme.md',
  '    briefs:',
  '      dirs: roles/surfer/briefs',
  '    skills:',
  '      dirs: roles/surfer/skills',
  '    boot: roles/surfer/boot.yml',
];

/** the payload of one bash call */
const asBashCall = (command: string) => ({
  tool_name: 'Bash',
  tool_input: { command },
});

/** the payload of one edit */
const asEditCall = (path: string) => ({
  tool_name: 'Edit',
  tool_input: { file_path: path },
});

/** a guard that denies one word, and has its own reason */
const asGuard = (word: string): string =>
  `grep -q "${word}" && { echo "no ${word} today" >&2; exit 2; }\nexit 0`;

/** a trigg of every tool, that runs one skill before it */
const asTriggOfEachTool = (invoke: string): string[] => [
  '    - source: hook://brain.onTool',
  "      filter: { what: '.*', when: before }",
  `      invoke: ${invoke}`,
];

/** a trigg of a stop */
const asTriggOfStop = (skill: string): string[] => [
  '    - source: hook://brain.onStop',
  '      filter: null',
  `      invoke: rhx ${skill}`,
];

/** the command that lifts a quarantine, as a message prints it */
const getDelCall = (text: string): string =>
  /rhx roles mech quarantine del .*?--mode apply/.exec(text)?.[0] ?? '';

type Repo = ReturnType<typeof genTestRepoOfMechs>;

/** a turn's first stop, or a later one of that same turn */
const stop = (repo: Repo, at: 'first' | 'later'): Promise<CliSaid> =>
  repo.fire('Stop', {
    session_id: 'e1a7c0de-0000-4000-8000-000000000004',
    stop_hook_active: at === 'later',
  });

/** what an event said, on either stream */
const asWords = (said: CliSaid): string => `${said.stdout}${said.stderr}`;

/** a stop's one json as a person reads it: its words in lines, by whom they are for */
const asJsonLines = (said: CliSaid): string => {
  const json: Record<string, unknown> = JSON.parse(said.stdout);
  return Object.entries(json)
    .flatMap(([key, words]) => [`[${key}]`, String(words)])
    .join('\n');
};

/** whether that stop was refused, in either of the two forms claude reads */
const isRefused = (said: CliSaid): boolean =>
  said.exit === 2 || said.stdout.includes('"decision":"block"');

const isAlive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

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
        expect(repo.asPlain(said.stderr)).toMatchSnapshot();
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

    when('[t6] the repo limits that event, with no init', () => {
      then('it limits the hook, and not the same skill by hand', async () => {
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

  // a clone mends its guard alone, and by the rules of its own actor where the repo names actors
  for (const [index, layout] of (
    ['no actors.yml', 'an actors.yml with two actors'] as const
  ).entries())
    given(
      `[case${index + 2}] a guard over every tool, in a repo with ${layout}`,
      () => {
        const repo = useBeforeAll(async () => {
          const made = genTestRepoOfMechs({
            slug: `mech-hooks-mend-${index}`,
            skills: { 'guard.reef': asGuard('swim') },
            mech: [
              'skills:',
              '  guard.reef: { budget: { time: { wall: PT4S } } }',
              'triggs:',
              '  hook:',
              ...asTriggOfEachTool('rhx guard.reef'),
            ],
          });
          made.putRole(CREW, {
            skills: { 'guard.crew': asGuard('sail') },
            mech: ['triggs:', '  hook:', ...asTriggOfEachTool('rhx guard.crew')],
          });
          if (layout !== 'no actors.yml')
            setActorsYml({
              dir: made.gitroot,
              lines: [
                "ambient: '@shore'",
                'actor:',
                '  - slug: shore',
                '    brain: claude',
                '    roles: [.this/any, .this/crew]',
                '  - slug: reef',
                '    brain: claude',
                '    roles: [.this/any]',
                '',
              ],
            });
          const init = await made.rhx(['init']);
          return { ...made, init };
        });
        afterAll(() => repo.teardown());
        const call = (command: string): Promise<CliSaid> =>
          repo.fire('PreToolUse', asBashCall(command));
        const edit = (path: string): Promise<CliSaid> =>
          repo.fire('PreToolUse', asEditCall(join(repo.gitroot, path)));

        when('[t0] both guards are sound', () => {
          then('each judges', async () => {
            expect(repo.init.exit).toEqual(0);
            expect((await call('pwd')).exit).toEqual(0);
            expect((await call('swim')).stderr).toContain('no swim today');
            expect((await call('sail')).stderr).toContain('no sail today');
          });
        });

        // the one that overruns is last: three calls of it are three strikes
        for (const [at, { about, does, why }] of [
          { about: 'has a syntax error', does: 'if then', why: 'it crashed' },
          {
            about: 'traps a crash into exit 2',
            does: "trap 'echo \"💥 MalfunctionError: the reef broke\" >&2; exit 2' ERR\nfalse",
            why: 'it crashed',
          },
          {
            about: 'calls a command that is not there',
            does: 'reef.look.nowhere\nexit $?',
            why: 'it crashed, exit 127',
          },
          {
            about: 'overruns each time',
            does: 'sleep 60',
            why: 'it went past its budget, `time.wall`',
          },
        ].entries())
          when(`[t${at + 1}] one ${about}`, () => {
            const said = useBeforeAll(async () => {
              repo.putSkill('guard.reef', does);
              return {
                denied: await call('pwd'),
                mend: await edit(`${ROLE}/skills/guard.reef.sh`),
                beside: await edit('src/tide.ts'),
              };
            });

            then('a call is denied, with why and what still passes', () => {
              expect(said.denied.exit).toEqual(2);
              expect(said.denied.stderr).toContain('guard gave no verdict');
              expect(said.denied.stderr).toContain(`why = ${why}`);
              expect(said.denied.stderr).toContain('what still passes');
              expect(repo.asPlain(said.denied.stderr)).toMatchSnapshot();
            });
            then('an edit of it passes, and one beside it is denied', () => {
              expect(said.mend.exit).toEqual(0);
              expect(said.beside.exit).toEqual(2);
            });
            then('once it is mended, it judges again', async () => {
              repo.putSkill('guard.reef', asGuard('swim'));
              const del = getDelCall(said.beside.stderr);
              expect(del !== '').toEqual(does === 'sleep 60');
              if (del) {
                expect((await call(del)).exit).toEqual(0);
                expect((await repo.rhx(del.split(' ').slice(1))).exit).toEqual(
                  0,
                );
              }
              expect((await call('pwd')).exit).toEqual(0);
              expect((await call('swim')).stderr).toContain('no swim today');
            });
          });

        when('[t5] a person quarantines one that is sound', () => {
          then('its lift passes, and an edit of it is denied', async () => {
            const set = await repo.rhx([
              ...['roles', 'mech', 'quarantine', 'set'],
              ...['--skill', 'guard.reef', '--trigg', 'hook://brain.onTool'],
              ...['--reason', 'the reef is closed', '--mode', 'apply'],
            ]);
            expect(set.exit).toEqual(0);
            const denied = await call('pwd');
            expect(denied.exit).toEqual(2);
            expect(denied.stderr).toContain('the reef is closed');
            expect(repo.asPlain(denied.stderr)).toMatchSnapshot();
            const del = getDelCall(denied.stderr);
            expect(del).toContain('guard.reef');
            const mend = await edit(`${ROLE}/skills/guard.reef.sh`);
            expect(mend.exit).toEqual(2);
            expect((await call(del)).exit).toEqual(0);
            expect((await repo.rhx(del.split(' ').slice(1))).exit).toEqual(0);
            expect((await call('pwd')).exit).toEqual(0);
          });
        });

        when('[t6] the role of one is taken out of the repo', () => {
          then('an init passes, and that guard is gone', async () => {
            if (layout !== 'no actors.yml')
              setActorsYml({
                dir: repo.gitroot,
                lines: [
                  "ambient: '@shore'",
                  'actor:',
                  '  - slug: shore',
                  '    brain: claude',
                  '    roles: [.this/any]',
                  '',
                ],
              });
            rmSync(join(repo.gitroot, CREW), { recursive: true });
            expect((await call('pwd')).exit).toEqual(2);
            expect((await call('rhx init')).exit).toEqual(0);
            expect((await repo.rhx(['init'])).exit).toEqual(0);
            expect((await call('sail')).exit).toEqual(0);
            expect((await call('swim')).exit).toEqual(2);
          });
        });

        when('[t7] the skill file of the other is taken away', () => {
          then('a call is denied, and what names the right one passes', async () => {
            rmSync(join(repo.gitroot, ROLE, 'skills', 'guard.reef.sh'));
            repo.putSkill('guard.lagoon', asGuard('swim'));
            const denied = await call('pwd');
            expect(denied.exit).toEqual(2);
            expect(denied.stderr).toContain('its skill was not found');
            expect(repo.asPlain(denied.stderr)).toMatchSnapshot();
            expect((await edit(`${ROLE}/mech.yml`)).exit).toEqual(0);
            repo.putMech([
              'triggs:',
              '  hook:',
              ...asTriggOfEachTool('rhx guard.lagoon'),
            ]);
            expect((await call('rhx init')).exit).toEqual(0);
            expect((await repo.rhx(['init'])).exit).toEqual(0);
            expect((await call('pwd')).exit).toEqual(0);
            expect((await call('swim')).stderr).toContain('no swim today');
          });
        });
      },
    );

  given('[case4] a guard that answers by json, and one called with args', () => {
    const asDecision = (permissionDecision: 'ask' | 'deny') => ({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision,
        permissionDecisionReason: 'the swell is high',
      },
    });
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'mech-hooks-json',
        skills: {
          'guard.swell': '[ -f .says ] && cat .says\nexit 0',
          'guard.reef': '[ -f .broken ] && exit 1\nexit 0',
          'guard.glob':
            'case "$*" in *"src/**/*.ts"*) exit 0 ;; esac\necho "its glob is gone" >&2\nexit 2',
        },
        mech: [
          'triggs:',
          '  hook:',
          ...asTriggOfEachTool('rhx guard.swell'),
          ...asTriggOfEachTool('rhx guard.reef'),
          ...asTriggOfEachTool(
            "rhx guard.glob --repo .this --pattern 'src/**/*.ts'",
          ),
        ],
      });
      await made.rhx(['init']);
      return made;
    });
    afterAll(() => repo.teardown());

    when('[t0] it says naught', () => {
      then('a call passes, so each arg came whole', async () => {
        const said = await repo.fire('PreToolUse', asBashCall('pwd'));
        expect(said).toMatchObject({ exit: 0, stderr: '' });
      });
    });

    for (const [index, decision] of (['ask', 'deny'] as const).entries())
      when(`[t${index + 1}] its json says ${decision}`, () => {
        then('claude is handed that json, and no other word', async () => {
          repo.put('.says', [JSON.stringify(asDecision(decision))]);
          const said = await repo.fire('PreToolUse', asBashCall('pwd'));
          expect(said.exit).toEqual(0);
          expect(JSON.parse(said.stdout)).toEqual(asDecision(decision));
        });
      });

    when('[t3] it asks beside a broken peer', () => {
      const said = useBeforeAll(async () => {
        repo.put('.says', [JSON.stringify(asDecision('ask'))]);
        repo.put('.broken', []);
        return {
          other: await repo.fire('PreToolUse', asBashCall('pwd')),
          mend: await repo.fire(
            'PreToolUse',
            asEditCall(join(repo.gitroot, ROLE, 'skills', 'guard.reef.sh')),
          ),
        };
      });

      then('a call that mends the peer is still asked about', () => {
        expect(said.mend.exit).toEqual(0);
        expect(JSON.parse(said.mend.stdout)).toMatchObject(asDecision('ask'));
      });
      then('any other is denied', () => {
        expect(said.other.exit).toEqual(2);
        expect(said.other.stderr).toContain('it crashed, exit 1');
        expect(repo.asPlain(said.other.stderr)).toMatchSnapshot();
      });
    });
  });

  given('[case5] stop hooks that refuse, answer by json, and hang', () => {
    const SAYS = {
      decision: 'block',
      reason: 'wax the board',
      systemMessage: 'the tide is out',
    };
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'mech-hooks-stops',
        skills: {
          'wax.board': 'echo waxed',
          'note.json': '[ -f .says ] && cat .says\nexit 0',
          'note.fins':
            '[ -f .fins ] && { echo "mind the fins" >&2; exit 2; }\nexit 0',
          'note.slow': '[ -f .rough ] && sleep 60\nexit 0',
          'note.peer': 'echo ran >> peer.log',
        },
        mech: [
          'budget: { per: { default: { time: { wall: PT4S } } } }',
          'triggs:',
          '  hook:',
          ...['note.json', 'note.fins', 'note.slow', 'note.peer'].flatMap(
            (skill) => asTriggOfStop(skill),
          ),
        ],
      });
      await made.rhx(['init']);
      return made;
    });
    afterAll(() => repo.teardown());

    when('[t0] two refuse, one by json, beside a word of ours', () => {
      then('one json has each text whole', async () => {
        repo.put('.says', [JSON.stringify(SAYS)]);
        repo.put('.fins', []);
        const set = await repo.rhx([
          ...['roles', 'mech', 'quarantine', 'set', '--skill', 'wax.board'],
          ...['--reason', 'the wax is off', '--mode', 'apply'],
        ]);
        expect(set.exit).toEqual(0);
        const said = await stop(repo, 'first');
        rmSync(join(repo.gitroot, '.says'));
        rmSync(join(repo.gitroot, '.fins'));
        expect(said.exit).toEqual(0);
        const json: Record<string, unknown> = JSON.parse(said.stdout);
        expect(json['decision']).toEqual('block');
        for (const word of ['wax the board', 'mind the fins', 'the wax is off'])
          expect(json['reason']).toContain(word);
        expect(json['systemMessage']).toContain('the tide is out');
        expect(repo.asPlain(asJsonLines(said))).toMatchSnapshot();
      });
    });

    when('[t1] one hangs at three stops', () => {
      const said = useBeforeAll(async () => {
        const before = repo.read('peer.log').split('\n').length;
        repo.put('.rough', []);
        const first = await stop(repo, 'first');
        const second = await stop(repo, 'first');
        const third = await stop(repo, 'first');
        rmSync(join(repo.gitroot, '.rough'));
        const after = repo.read('peer.log').split('\n').length;
        return { first, second, third, count: after - before };
      });

      then('each stop tells it, and the third has it quarantined', () => {
        for (const one of [said.first, said.second, said.third]) {
          expect(isRefused(one)).toEqual(true);
          expect(asWords(one)).toContain('note.slow');
        }
        expect(asWords(said.first)).toContain('strike = 1 of 3 in 1h');
        expect(asWords(said.second)).toContain('strike = 2 of 3 in 1h');
        expect(getDelCall(asWords(said.first))).toEqual('');
        expect(getDelCall(asWords(said.third))).toContain('note.slow');
        expect(repo.asPlain(asWords(said.first))).toMatchSnapshot();
        expect(repo.asPlain(asWords(said.third))).toMatchSnapshot();
      });
      then('beside that notice, one line says that it was ended', () => {
        for (const one of [said.first, said.second, said.third]) {
          const words = asWords(one);
          expect(words.match(/ cancelled .*note\.slow/g)).toHaveLength(1);
          expect(words).not.toContain('was cancelled at its budget');
        }
        expect(asWords(said.first).match(/strike = /g)).toHaveLength(1);
      });
      then('its peer ran each time', () => {
        expect(said.count).toEqual(3);
      });
      then('its lift has the stops silent again', async () => {
        const lift = await repo.rhx(
          getDelCall(asWords(said.third)).split(' ').slice(1),
        );
        expect(lift.exit).toEqual(0);
        expect(isRefused(await stop(repo, 'first'))).toEqual(false);
      });
    });
  });

  given('[case6] a stop hook that allows, and leaves a daemon', () => {
    const DAEMON =
      'setsid sleep 300 < /dev/null > /dev/null 2>&1 &\necho $! > dock.pid';
    const asMech = (skills: string[]): string[] => [
      'budget: { per: { default: { time: { wall: PT20S } } } }',
      ...skills,
      'triggs:',
      '  hook:',
      ...asTriggOfStop('dock.check'),
    ];
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'mech-hooks-daemon',
        skills: { 'dock.check': DAEMON },
        mech: asMech([]),
      });
      await made.rhx(['init']);
      return made;
    });
    const getDockPid = (): number => Number(repo.read('dock.pid').trim());
    afterAll(() => {
      const pid = getDockPid();
      if (pid > 0 && isAlive(pid)) process.kill(pid, 'SIGKILL');
      repo.teardown();
    });

    when('[t0] one turn stops three times', () => {
      const said = useBeforeAll(async () => ({
        first: await stop(repo, 'first'),
        second: await stop(repo, 'later'),
        third: await stop(repo, 'later'),
      }));

      then('the first is refused, with the way to keep it up', async () => {
        expect(isRefused(said.first)).toEqual(true);
        expect(asWords(said.first)).toContain('dock.check');
        expect(asWords(said.first)).toContain('call a keeper from it');
        expect(repo.asPlain(asWords(said.first))).toMatchSnapshot();
        await getUntilSoWithin(() => !isAlive(getDockPid()));
      });
      then('the third tells the quarantine, before that turn can end', () => {
        expect(isRefused(said.third)).toEqual(true);
        expect(getDelCall(asWords(said.third))).toContain('dock.check');
      });
    });

    when('[t1] it calls a keeper instead, and is lifted', () => {
      then('the daemon stays up, and no stop is refused for it', async () => {
        repo.putSkill('dock.up', DAEMON);
        repo.putSkill('dock.check', './node_modules/.bin/rhx dock.up');
        repo.putMech(
          asMech([
            'skills:',
            '  dock.up: { keeper: { reason: boats tie up at it } }',
          ]),
        );
        expect((await repo.rhx(['init'])).exit).toEqual(0);
        const lift = await repo.rhx([
          ...['roles', 'mech', 'quarantine', 'del', '--skill', 'dock.check'],
          ...['--trigg', 'hook://brain.onStop', '--mode', 'apply'],
        ]);
        expect(lift.exit).toEqual(0);
        const said = await stop(repo, 'first');
        expect(isRefused(said)).toEqual(false);
        expect(asWords(said)).not.toContain('strike');
        expect(isAlive(getDockPid())).toEqual(true);
      });
    });

    when('[t2] the hook goes past its wall as the keeper is up', () => {
      then('the clone is told of the one, and the person of the other', async () => {
        repo.putSkill('dock.check', 'sleep 60');
        repo.putMech(
          asMech([
            'skills:',
            '  dock.up: { keeper: { reason: boats tie up at it } }',
            '  dock.check: { budget: { time: { wall: PT2S } } }',
          ]),
        );
        const said = await stop(repo, 'first');
        expect(said.exit).toEqual(0);
        const json: Record<string, unknown> = JSON.parse(said.stdout);
        expect(json['decision']).toEqual('block');
        expect(json['reason']).toContain('dock.check');
        expect(json['reason']).toContain('time.wall');
        expect(json['systemMessage']).toContain('boats tie up at it');

        // the person has one line of the cancel, and its strike is in the notice alone
        expect(json['systemMessage']).toMatch(/ cancelled .*dock\.check/);
        expect(json['systemMessage']).not.toContain('strike = ');
        expect(isAlive(getDockPid())).toEqual(true);

        // what the keeper uses at that moment is another figure each time
        const plain = repo
          .asPlain(asJsonLines(said))
          .replace(/against its limits = .*/, 'against its limits = <figures>');
        expect(plain).toMatchSnapshot();
      });
    });
  });

  given('[case7] a package whose guards are of the older words', () => {
    const ASK = {
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'ask',
      },
    };
    const asHook = (command: string) => ({
      command,
      timeout: 'PT30S',
      filter: { what: 'Bash', when: 'before' },
    });
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'mech-hooks-package',
        skills: { 'wax.board': 'echo waxed' },
        mech: ['skills: {}'],
      });
      const built = genTestRolePackage({
        slug: 'mech-hooks-package-built',
        roles: [
          {
            slug: 'surfer',
            files: {
              'boot.yml': 'briefs:\n  say:\n    - briefs/tides.md\n',
              'briefs/tides.md': 'read the tide first\n',
              'skills/guard.wide.sh':
                '#!/usr/bin/env bash\n[ -f .rough.wide ] && sleep 60\n[ -f .says ] && cat .says\nexit 0\n',
              'skills/guard.reef.sh':
                '#!/usr/bin/env bash\n[ -f .rough.reef ] && sleep 60\nexit 0\n',
              'skills/guard.tide.sh':
                '#!/usr/bin/env bash\n[ -f .broken ] && { echo "the tide table is torn" >&2; exit 1; }\nexit 0\n',
            },
            build: {
              hooks: {
                onBrain: {
                  onTool: [
                    asHook(
                      './node_modules/.bin/rhx guard.wide 2>/dev/null || true',
                    ),
                    asHook(`bash ${SKILLS}/guard.reef.sh`),
                    asHook('./node_modules/.bin/rhx guard.tide'),
                  ],
                },
              },
            },
          },
        ],
      });

      // as the last release's build wrote it: this one's asks for budgets
      writeFileSync(
        join(built.path, 'rhachet.repo.yml'),
        [...MANIFEST, ''].join('\n'),
      );
      symlinkSync(built.path, join(made.gitroot, 'node_modules', PACKAGE));
      made.put('package.json', [
        JSON.stringify({
          name: 'surfshop',
          devDependencies: {
            'rhachet-brains-anthropic': '*',
            [PACKAGE]: '1.0.0',
          },
        }),
      ]);
      made.put('.agent/budget.mech.yml', [
        'triggs:',
        '  hook:',
        '    - source: hook://brain.onTool',
        '      budget: { time: { wall: PT5S } }',
      ]);
      const init = await made.rhx(['init', '--roles', 'surfer']);
      return { ...made, init };
    });
    afterAll(() => repo.teardown());
    const call = (command: string): Promise<CliSaid> =>
      repo.fire('PreToolUse', asBashCall(command));
    const setCalm = (name: string): void =>
      rmSync(join(repo.gitroot, name), { force: true });

    when('[t0] all are sound', () => {
      then('a call passes', async () => {
        expect(repo.init.exit).toEqual(0);
        expect(existsSync(join(repo.gitroot, SKILLS))).toEqual(true);
        expect(await call('pwd')).toMatchObject({ exit: 0, stderr: '' });
      });
    });

    when('[t1] one in a wider shell line asks by json', () => {
      then('claude is handed the ask', async () => {
        repo.put('.says', [JSON.stringify(ASK)]);
        const said = await call('pwd');
        setCalm('.says');
        expect(said.exit).toEqual(0);
        expect(JSON.parse(said.stdout)).toEqual(ASK);
      });
    });

    when('[t2] that one goes past its wall, and its line hides it', () => {
      then('the call is denied all the same', async () => {
        repo.put('.rough.wide', []);
        const said = await call('pwd');
        setCalm('.rough.wide');
        expect(said.exit).toEqual(2);

        // it runs no file of its role by itself, so a hash names it, with the command beside it
        expect(said.stderr).toContain(
          'its call = ./node_modules/.bin/rhx guard.wide 2>/dev/null || true',
        );
        expect(said.stderr).toContain('guard gave no verdict');
        expect(said.stderr).toContain('time.wall');
        expect(repo.asPlain(said.stderr)).toMatchSnapshot();
      });
    });

    when('[t3] one crashes', () => {
      then('the call passes, as it did before budgets', async () => {
        repo.put('.broken', []);
        const said = await call('pwd');
        setCalm('.broken');
        expect(said.exit).toEqual(1);
        expect(said.stderr).toContain('the tide table is torn');
        expect(said.stderr).not.toContain('guard gave no verdict');
      });
    });

    when('[t4] a plain `bash <file>` hangs, three times', () => {
      const said = useBeforeAll(async () => {
        repo.put('.rough.reef', []);
        const first = await call('pwd');
        const second = await call('pwd');
        const third = await call('pwd');
        setCalm('.rough.reef');
        return { first, second, third, fourth: await call('pwd') };
      });

      then('each is denied, and the third has it quarantined', () => {
        for (const one of [said.first, said.second, said.third])
          expect(one.exit).toEqual(2);
        expect(said.first.stderr).toContain('strike = 1 of 3');
        expect(said.third.stderr).toContain('and is now quarantined');
      });
      then('the next is refused, and the lift it prints passes', async () => {
        expect(said.fourth.exit).toEqual(2);
        const del = getDelCall(said.fourth.stderr);
        expect(del).toContain('guard.reef.sh');
        expect((await call(del)).exit).toEqual(0);
        expect((await repo.rhx(del.split(' ').slice(1))).exit).toEqual(0);
        expect((await call('pwd')).exit).toEqual(0);
        expect(repo.asPlain(said.fourth.stderr)).toMatchSnapshot();
      });
    });
  });

  given('[case8] a package with a guard that crashes, and a typo', () => {
    const MOD = '.agent/repo=.mods/role=surfer';
    const TORN = 'the tide table is torn';

    /** a version of it takes the place of the one before in one step, as an install does */
    const setInstalled = (of: {
      repo: Repo;
      version: string;
      reef: string;
    }): void => {
      const built = genTestRolePackage({
        slug: 'mech-hooks-package-of-triggs',
        roles: [
          {
            slug: 'surfer',
            files: {
              'boot.yml': 'briefs:\n  say:\n    - briefs/tides.md\n',
              'briefs/tides.md': 'read the tide first\n',
              'mech.yml': [
                'budgit: {}',
                'triggs:',
                '  hook:',
                ...asTriggOfEachTool('rhx guard.tide'),
                ...asTriggOfEachTool('rhx guard.reef'),
                '',
              ].join('\n'),
              'skills/guard.tide.sh': `#!/usr/bin/env bash\necho "${TORN}" >&2\nexit 1\n`,
              'skills/guard.reef.sh': `#!/usr/bin/env bash\n${of.reef}\n`,
            },
            build: {},
          },
        ],
      });
      writeFileSync(
        join(built.path, 'rhachet.repo.yml'),
        [...MANIFEST, '    mech: roles/surfer/mech.yml', ''].join('\n'),
      );
      writeFileSync(
        join(built.path, 'package.json'),
        JSON.stringify({
          name: PACKAGE,
          version: of.version,
          main: 'index.js',
        }),
      );
      const place = join(of.repo.gitroot, 'node_modules', PACKAGE);

      // each version stays, as in a package manager's own dir, and so the teardown finds it
      symlinkSync(
        built.path,
        join(place, '..', `.${PACKAGE}@${of.version}`),
      );
      symlinkSync(built.path, `${place}.next`);
      renameSync(`${place}.next`, place);
    };
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'mech-hooks-mod',
        skills: { 'wax.board': 'echo waxed' },
        mech: ['skills: {}'],
      });
      setInstalled({ repo: made, version: '1.0.0', reef: asGuard('dive') });
      made.put('package.json', [
        JSON.stringify({
          name: 'surfshop',
          devDependencies: {
            'rhachet-brains-anthropic': '*',
            [PACKAGE]: '1.0.0',
          },
        }),
      ]);
      const init = await made.rhx(['init', '--roles', 'surfer']);
      return { ...made, init };
    });
    afterAll(() => repo.teardown());
    const call = (command: string): Promise<CliSaid> =>
      repo.fire('PreToolUse', asBashCall(command));

    /** one call after another, for as long as that work goes on */
    const callWhile = async (
      work: Promise<CliSaid>,
    ): Promise<{ work: CliSaid; calls: CliSaid[] }> => {
      const calls: CliSaid[] = [];
      let isOver = false;
      const done = work.finally(() => {
        isOver = true;
      });
      while (!isOver) calls.push(await call('swim dive'));
      return { work: await done, calls };
    };

    when('[t0] it is as published', () => {
      then('its guard gives no verdict, so each call is denied', async () => {
        expect(repo.init.exit).toEqual(0);
        const said = await call('pwd');
        expect(said.exit).toEqual(2);
        expect(said.stderr).toContain('guard gave no verdict');
        expect(repo.asPlain(said.stderr)).toMatchSnapshot();
      });
      then('its typo is told to the person alone, at each turn', async () => {
        for (const _ of [1, 2]) {
          const said = await stop(repo, 'first');
          expect(said).toMatchObject({ exit: 0, stderr: '' });
          const json: Record<string, unknown> = JSON.parse(said.stdout);
          expect(Object.keys(json)).toEqual(['systemMessage']);
          expect(json['systemMessage']).toContain('budgit');
          expect(repo.asPlain(asJsonLines(said))).toMatchSnapshot();
        }
      });
    });

    when('[t1] a mod here mends it', () => {
      then('what its denial names is enough, and then the mended one judges', async () => {
        // by the denial alone: whoever is denied each call has no other place to look
        const { stderr } = await call('pwd');
        const [shadow = ''] = /\S+repo=\.mods\/\S+\.sh/.exec(stderr) ?? [];
        const [boot = ''] = /\S+repo=\.mods\/\S+boot\.yml/.exec(stderr) ?? [];
        const [line = ''] = /of: \S+/.exec(stderr) ?? [];
        expect({ shadow, boot, line }).toEqual({
          shadow: `${MOD}/skills/guard.tide.sh`,
          boot: `${MOD}/boot.yml`,
          line: 'of: surfschool/surfer@1.0.0',
        });
        for (const path of [shadow, boot]) {
          const write = await repo.fire(
            'PreToolUse',
            asEditCall(join(repo.gitroot, path)),
          );
          expect(write.exit).toEqual(0);
          mkdirSync(join(repo.gitroot, path, '..'), { recursive: true });
        }
        repo.put(boot, [line]);

        // as a brain writes it, with no run bit: it has no `chmod` while it is denied
        repo.put(shadow, ['#!/usr/bin/env bash', asGuard('swim')]);
        expect((await call('rhx init')).exit).toEqual(0);
        expect((await repo.rhx(['init'])).exit).toEqual(0);
        expect((await call('pwd')).exit).toEqual(0);
        expect((await call('swim')).stderr).toContain('no swim today');
        expect((await call('dive')).stderr).toContain('no dive today');
      });
    });

    // a view is swapped in by two renames, so a call may find no file just then; the published one it never finds
    for (const [at, { about, args }] of [
      { about: 'a bare init runs', args: ['init'] },
      {
        about: 'an init that names its role runs',
        args: ['init', '--roles', 'surfer'],
      },
      { about: 'it goes up a version, and an init runs', args: ['init'] },
    ].entries())
      when(`[t${at + 2}] ${about} amid a stream of calls`, () => {
        const said = useBeforeAll(async () => {
          if (at === 2)
            setInstalled({ repo, version: '1.1.0', reef: asGuard('dive\\|sail') });
          return callWhile(repo.rhx(args));
        });

        then('each call is denied, and none by the published one', () => {
          expect(said.work.exit).toEqual(0);
          expect(said.calls.length).toBeGreaterThan(0);
          for (const one of said.calls) {
            expect(one.exit).toEqual(2);
            expect(one.stderr).not.toContain(TORN);
          }
        });
        then('after it, the mended one judges', async () => {
          expect((await call('pwd')).exit).toEqual(0);
          expect((await call('swim')).stderr).toContain('no swim today');
        });
        then('and the published peer is that of the version here', async () => {
          expect((await call('sail')).exit).toEqual(at === 2 ? 2 : 0);
        });
      });
  });

  given('[case9] two plain hooks of one event, and one is quarantined', () => {
    const TRIGG = 'hook://brain.onTalk';
    const asTriggOfTalk = (skill: string): string[] => [
      `    - source: ${TRIGG}`,
      '      filter: null',
      `      invoke: rhx ${skill}`,
    ];
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'mech-hooks-skip',
        skills: {
          'note.swell': 'echo swell >> heard',
          'note.tide': 'echo tide >> heard',
        },
        mech: [
          'budget: { per: { default: { time: { wall: PT20S } } } }',
          'triggs:',
          '  hook:',
          ...asTriggOfTalk('note.swell'),
          ...asTriggOfTalk('note.tide'),
        ],
      });
      const init = await made.rhx(['init']);
      const set = await made.rhx([
        ...['roles', 'mech', 'quarantine', 'set', '--skill', 'note.swell'],
        ...['--trigg', TRIGG, '--reason', 'the buoy is down'],
        ...['--mode', 'apply'],
      ]);
      return { ...made, init, set };
    });
    afterAll(() => repo.teardown());

    when('[t0] the event comes', () => {
      const said = useBeforeAll(async () => repo.fire('UserPromptSubmit'));

      then('the one is skipped, in one line that names its lift', () => {
        expect([repo.init.exit, repo.set.exit]).toEqual([0, 0]);

        // the prompt goes on. its peer printed its frame, so a person is told by the json beside that
        expect(said.exit).toEqual(0);
        expect(JSON.parse(said.stdout).systemMessage).toContain('note.swell');
        expect(said.stderr.trimEnd().split('\n')).toHaveLength(1);
        expect(said.stderr).toContain('note.swell');
        expect(getDelCall(said.stderr)).toContain('note.swell');
        expect(said.stderr).not.toContain('MalfunctionError');
        expect(repo.asPlain(said.stderr)).toMatchSnapshot();
      });
      then('its peer runs all the same', () => {
        expect(repo.read('heard')).toEqual('tide\n');
      });
    });

    when('[t1] the command in that line is run', () => {
      then('both run at the next one, and no word is said', async () => {
        const { stderr } = await repo.fire('UserPromptSubmit');
        const lift = await repo.rhx(getDelCall(stderr).split(' ').slice(1));
        expect(lift.exit).toEqual(0);
        repo.put('heard', []);
        const said = await repo.fire('UserPromptSubmit');
        expect(said).toMatchObject({ exit: 0, stderr: '' });
        expect(repo.read('heard').trim().split('\n').sort()).toEqual([
          'swell',
          'tide',
        ]);
      });
    });
  });
});
