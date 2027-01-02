import { given, then, useBeforeAll, useThen, when } from 'test-fns';

import { asShellLinesOfDetached } from '@/blackbox/.test/assets/asShellLinesOfDetached';
import { asMechLedgerReachMasked } from '@/blackbox/.test/infra/asMechLedgerReachMasked';
import { asMechReportFigureless } from '@/blackbox/.test/infra/asMechReportFigureless';
import {
  type CliSaid,
  genTestRepoOfMechs,
} from '@/blackbox/.test/infra/genTestRepoOfMechs';
import { getUntilSoWithin } from '@/blackbox/.test/infra/getUntilSoWithin';

import { chmodSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';

jest.setTimeout(300_000);

type Repo = ReturnType<typeof genTestRepoOfMechs>;

const MECH_YML = '.agent/repo=.this/role=any/mech.yml';
const BUDGET_YML = '.agent/budget.mech.yml';
const CACHE = '.agent/.cache/repo=rhachet';
const SOUND = 'echo "12 waves counted"';
const LOOPED = 'while :; do sleep 0.1; done';

/** what the step before the first one said */
const SAID_NONE: CliSaid = { exit: null, stdout: '', stderr: '' };

/** one more move of a person, or of the claude they have open */
type Step = {
  does: string;

  /** what they write or wait for, just before */
  first?: (repo: Repo) => void | Promise<unknown>;

  /** what they type, or an event that claude fires; by what the last one said, where it copies from that */
  move:
    | { type: string[] | ((last: CliSaid) => string[]) }
    | { claude: 'ends its turn' }
    | { claude: 'calls a shell'; command: string };

  exit: number;

  /** what must be in the answer, whatever a resnap may take */
  says: string[];
  saysNot?: string[];

  /** a report is all figures, and each one is another on each run */
  figures?: 'masked';
};

const ENDS_ITS_TURN = { claude: 'ends its turn' } as const;
const INIT = { type: ['init'] };
const INIT_FINE = {
  does: 'they run init',
  move: INIT,
  exit: 0,
  says: ['✨ hooks'],
  saysNot: ['fault'],
};

/** write a file of the repo, as an editor would */
const puts =
  (path: string, lines: string[]) =>
  (repo: Repo): void =>
    repo.put(path, lines);

const asMove = (move: Step['move'], last: CliSaid) => {
  if ('type' in move) {
    const args = typeof move.type === 'function' ? move.type(last) : move.type;
    const typed = args.flatMap((arg) => [/[\s"]/.test(arg) ? `'${arg}'` : arg]);
    return {
      shown: `$ rhx ${typed.join(' ')}`,
      make: (repo: Repo) => repo.rhx(args),
    };
  }
  if ('command' in move)
    return {
      shown: `[claude calls its shell: ${move.command}]`,
      make: (repo: Repo) =>
        repo.fire('PreToolUse', { tool_input: { command: move.command } }),
    };
  return {
    shown: '[claude ends its turn]',
    make: (repo: Repo) =>
      repo.fire('Stop', {
        session_id: 'e1a7c0de-0000-4000-8000-000000000001',
        stop_hook_active: false,
      }),
  };
};

/**
 * one path, walked step by step
 *
 * .note = each step is its own test, and leaves to the next what it did. the snapshot is the whole of what was said, since
 *   whether an answer reads well, and names the next move, shows in all of its words alone
 */
const walk = (input: {
  repo: () => Repo;
  steps: Step[];
}): void => {
  // what each step said, by its `useThen`, for the step after it
  const saids: CliSaid[] = [];
  input.steps.forEach((step, index) =>
    when(`[t${index}] ${step.does}`, () => {
      const said = useThen(
        `it exits ${step.exit}, and says what to do next`,
        async () => {
          const repo = input.repo();
          await step.first?.(repo);
          const { shown, make } = asMove(
            step.move,
            saids[index - 1] ?? SAID_NONE,
          );
          const answer = await make(repo);
          const words = `${answer.stdout}${answer.stderr}`;
          expect({ exit: answer.exit, words }).toMatchObject({
            exit: step.exit,
          });
          for (const word of step.says) expect(words).toContain(word);
          for (const word of step.saysNot ?? [])
            expect(words).not.toContain(word);
          // each part by itself: a cost that follows other words is taken for that of a boot, and masked whole
          // and how far back a ledger goes is told by the hour of the day
          const plain = asMechLedgerReachMasked(
            `${repo.asPlain(shown)}\n${repo.asPlain(words)}`,
          ).replace(/\b[0-9a-f]{8}(?:-\d+){2}\b/g, '<slug>');
          expect(
            `${step.figures ? asMechReportFigureless(plain) : plain}\n(exit ${answer.exit})`,
          ).toMatchSnapshot();
          return answer;
        },
      );
      saids.push(said);
    }),
  );
};

/** a repo of its own for one path, gone as the path ends */
const useRepo = (input: {
  slug: string;
  skills: Record<string, string>;
  mech: string[];
}): (() => Repo) => {
  const repo = useBeforeAll(async () =>
    genTestRepoOfMechs({ ...input, slug: `mech-walks-${input.slug}` }),
  );
  afterAll(() => repo.teardown());
  return () => repo;
};

const isThere = (repo: Repo, path: string): boolean =>
  existsSync(join(repo.gitroot, path));

/**
 * .what = the paths of the mechs, each walked as a person would: what they type, and every word they are told
 * .why = a suite of one part asserts on a word or two of an answer. these show the whole of it, in the order a person meets it, so a
 *   hint that is wrong, or a step that no one names, is there for a reviewer to see
 *
 * .note = these have a walk in a suite of their own: strikes up to a quarantine and its cure (`roles.mech.journey`), a database in
 *   docker (`roles.skills.keepers`), a box where no one can be watched (`mech.bundle`), and the ledger as it is followed
 *   (`roles.mech.reports`)
 */
describe('roles.mech.walks.acceptance', () => {
  // an init also takes away the box of any keeper whose worktree is gone, and says so. one init here clears what an earlier run left
  beforeAll(async () => {
    const repo = genTestRepoOfMechs({
      slug: 'mech-walks-clear',
      skills: { 'wave.count': SOUND },
      mech: ['skills: {}'],
    });
    await repo.rhx(['init']);
    repo.teardown();
  });

  given('[case1] a role with no budget, whose author writes its first', () => {
    const repo = useRepo({
      slug: 'first',
      skills: { 'wave.count': SOUND },
      mech: ['skills: {}'],
    });
    walk({
      repo,
      steps: [
        { ...INIT_FINE, does: 'they run init in a fresh clone of it' },
        {
          does: 'they call the skill',
          move: { type: ['wave.count'] },
          exit: 0,
          says: ['12 waves counted'],
          saysNot: ['budget'],
        },
        {
          does: 'they ask what it costs',
          move: { type: ['roles', 'mech', 'cost'] },
          exit: 0,
          says: ['skill=wave.count · call · 1 invocation · no budget'],
          figures: 'masked',
        },
        {
          does: 'they write one, with a unit that is none',
          first: puts(MECH_YML, [
            'skills:',
            '  wave.count: { budget: { time: { wall: PT3S, cpu: soon } } }',
          ]),
          move: INIT,
          exit: 0,
          says: ['skills.wave.count.budget.time.cpu', "write one as 'PT15S'"],
        },
        {
          does: 'they write a key as a report has it',
          first: puts(MECH_YML, [
            'skills:',
            '  wave.count: { budget: { iron: { ram.size: MiB 64 } } }',
          ]),
          move: INIT,
          exit: 0,
          says: ['write it as `ram: { size: … }`'],
        },
        {
          ...INIT_FINE,
          does: 'they write it as the fix says',
          first: puts(MECH_YML, [
            'skills:',
            '  wave.count: { budget: { iron: { ram: { size: MiB 64 } } } }',
          ]),
        },
        {
          does: 'they call it under its budget',
          move: { type: ['wave.count'] },
          exit: 0,
          says: ['12 waves counted'],
          saysNot: ['budget'],
        },
      ],
    });
  });

  given('[case2] a guard that hangs, and the clone it stops', () => {
    const repo = useRepo({
      slug: 'guard',
      skills: { 'guard.reef': LOOPED },
      mech: [
        'skills:',
        '  guard.reef: { budget: { time: { wall: PT1S } } }',
        'triggs:',
        '  hook:',
        '    - source: hook://brain.onTool',
        "      filter: { what: 'Bash', when: before }",
        '      invoke: rhx guard.reef',
      ],
    });
    const PWD = { claude: 'calls a shell', command: 'pwd' } as const;
    walk({
      repo,
      steps: [
        INIT_FINE,
        {
          does: 'a shell call waits on it',
          move: PWD,
          exit: 2,
          says: ['strike = 1 of 3', 'so this call is denied'],
        },
        {
          does: 'a second one does',
          move: PWD,
          exit: 2,
          says: ['strike = 2 of 3'],
        },
        {
          does: 'a third one does',
          move: PWD,
          exit: 2,
          says: ['strike = 3 of 3', 'is now quarantined'],
        },
        {
          does: 'a fourth is denied at once',
          move: PWD,
          exit: 2,
          says: ['guard.reef is quarantined', 'what still passes'],
        },
        {
          does: 'it asks what is quarantined, which still passes',
          move: {
            claude: 'calls a shell',
            command: 'rhx roles mech quarantine get',
          },
          exit: 0,
          says: [],
        },
        {
          does: 'it ends its turn',
          move: ENDS_ITS_TURN,
          exit: 2,
          says: ['1 mech quarantined', 'quarantine del', 'quarantine snooze'],
        },
        {
          does: 'it mends the guard, and lifts it',
          first: (at) => at.putSkill('guard.reef', 'exit 0'),
          move: {
            type: [
              ...['roles', 'mech', 'quarantine', 'del'],
              ...['--skill', 'guard.reef', '--mode', 'apply'],
            ],
          },
          exit: 0,
          says: ['lifted 1'],
        },
        { does: 'its shell call passes', move: PWD, exit: 0, says: [] },
      ],
    });
  });

  given('[case3] a skill that leaves a process alive', () => {
    const repo = useRepo({
      slug: 'leave',
      skills: {
        'tide.feed': [
          ...asShellLinesOfDetached({ name: 'tide-feed-81', seconds: 300 }),
          'echo "the feed is up"',
        ].join('\n'),
      },
      mech: ['skills:', '  tide.feed: { budget: { time: { wall: PT10S } } }'],
    });
    walk({
      repo,
      steps: [
        INIT_FINE,
        {
          does: 'they call it',
          move: { type: ['tide.feed'] },
          exit: 0,
          says: [
            'left a process alive',
            'tide-feed-81 300',
            'keeper: { reason:',
          ],
        },
        {
          ...INIT_FINE,
          does: 'they say why it has to live on, as the fix says',
          first: puts(MECH_YML, [
            'skills:',
            '  tide.feed:',
            '    keeper: { reason: the tests read the tide from it }',
            '    budget: { iron: { ram: { size: MiB 64 } } }',
          ]),
        },
        {
          does: 'they call it again',
          move: { type: ['tide.feed'] },
          exit: 0,
          says: ['the feed is up'],
          saysNot: ['strike'],
        },
        {
          does: 'claude ends its turn, with that up',
          move: ENDS_ITS_TURN,
          exit: 0,
          says: ['1 keeper up', 'the tests read the tide from it'],
          saysNot: ['"decision":"block"'],
        },
        {
          does: 'they ask what is kept up',
          move: { type: ['roles', 'skills', 'keepers', 'get'] },
          exit: 0,
          says: ['skill=tide.feed', 'keepers del --skill tide.feed'],
        },
        {
          does: 'they end it',
          move: {
            type: ['roles', 'skills', 'keepers', 'del', '--skill', 'tide.feed'],
          },
          exit: 0,
          says: ['ended = all that it kept up'],
        },
        {
          does: 'its role lets it go',
          first: puts(MECH_YML, ['skills: {}']),
          move: INIT,
          exit: 0,
          says: ["1 keeper's box taken away"],
        },
      ],
    });
  });

  given('[case4] a role that may have one skill at work, in a little ram', () => {
    const repo = useRepo({
      slug: 'sum',
      skills: {
        'sea.fill': 'ulimit -v 800000; exec tail /dev/zero > /dev/null',
        'wax.grind':
          'head -c 60M /dev/zero | sha256sum > /dev/null; echo ground',
        'crew.poll':
          'touch up; for _ in {1..1200}; do [ -e go ] && break; sleep 0.05; done; echo polled',
      },
      mech: [
        'budget:',
        '  sum: { iron: { ram: { size: MiB 64 } }, proc: { width: TASK 1 } }',
        'skills:',
        '  wax.grind: { budget: { iron: { cpu: { rate: CORE 0.3 } } } }',
      ],
    });
    walk({
      repo,
      steps: [
        INIT_FINE,
        {
          does: 'one fills it by itself',
          move: { type: ['sea.fill'] },
          exit: 201,
          says: ['strike = none', 'iron.ram.size of its own'],
        },
        {
          does: 'one goes at the pace that its rate allows',
          move: { type: ['wax.grind'] },
          exit: 0,
          says: ['ground'],
          saysNot: ['strike'],
        },
        {
          does: 'one is called as another is at work',
          first: async (at) => {
            void at.rhx(['crew.poll']);
            await getUntilSoWithin(() => isThere(at, 'up'));
          },
          move: { type: ['wax.grind'] },
          exit: 2,
          says: ['never started', 'skill=crew.poll', 'strike = none'],
        },
        {
          does: 'they read the ledger',
          first: async (at) => {
            at.put('go', []);

            // the peer is over, and its ledger line is written, once no process of it is left
            await getUntilSoWithin(() => at.getAllProcesses().length === 0);
          },
          move: { type: ['roles', 'mech', 'ledger'] },
          exit: 0,
          says: ['cancelled, role-spent', 'refused, role-full'],
          figures: 'masked',
        },
        {
          does: 'they ask what that skill costs',
          move: { type: ['roles', 'mech', 'cost', '--skill', 'wax.grind'] },
          exit: 0,
          says: ['it slowed them for'],
          figures: 'masked',
        },
      ],
    });
  });

  given('[case5] a skill of which one may be at work', () => {
    const repo = useRepo({
      slug: 'width',
      skills: {
        'crew.poll':
          'touch up; for _ in {1..1200}; do [ -e go ] && break; sleep 0.05; done; echo polled',
      },
      mech: ['skills:', '  crew.poll: { budget: { proc: { width: TASK 1 } } }'],
    });
    walk({
      repo,
      steps: [
        INIT_FINE,
        {
          does: 'it is called twice at once',
          first: async (at) => {
            void at.rhx(['crew.poll']);
            await getUntilSoWithin(() => isThere(at, 'up'));
          },
          move: { type: ['crew.poll'] },
          exit: 2,
          says: ['1 invocation live', 'strike = 1 of 3'],
        },
        {
          does: 'it is called once the first is over',
          first: async (at) => {
            at.put('go', []);
            await getUntilSoWithin(() => at.getAllProcesses().length === 0);
          },
          move: { type: ['crew.poll'] },
          exit: 0,
          says: ['polled'],
        },
      ],
    });
  });

  given('[case6] a skill by the clock, each minute', () => {
    const CRON = 'cron://PT1M';
    const TILL_A_TICK = 'PT150S';
    const repo = useRepo({
      slug: 'cron',
      skills: {
        'tide.log': 'cat >> tides.log; echo "the tide is noted"',
      },
      mech: [
        'skills:',
        '  tide.log: { budget: { time: { wall: PT2S } } }',
        'triggs:',
        '  cron:',
        `    - source: rhx get ${CRON} --output echo`,
        '      invoke: rhx tide.log',
      ],
    });
    const untilOnRecord = (at: Repo, words: string): Promise<unknown> =>
      getUntilSoWithin(
        () => JSON.stringify(at.getAllRecords()).includes(words),
        TILL_A_TICK,
      );
    const quarantine = (...args: string[]) => ({
      type: ['roles', 'mech', 'quarantine', ...args],
    });
    walk({
      repo,
      steps: [
        {
          does: 'they run init',
          move: INIT,
          exit: 0,
          says: [CRON, 'skill=tide.log · installed'],
        },
        {
          does: 'its timer woke it, and they ask after it',
          first: (at) => untilOnRecord(at, '"trigg":"cron://PT1M"'),
          move: { type: ['get', CRON] },
          exit: 0,
          says: ['last ended', 'ledger --invocation'],
        },
        {
          does: 'they ask what it wrote, as that says to',
          move: {
            type: (last) => [
              ...['roles', 'mech', 'ledger', '--invocation'],
              /--invocation (\S+)/.exec(last.stdout)?.[1] ?? '',
            ],
          },
          exit: 0,
          says: ['the tide is noted'],
          figures: 'masked',
        },
        {
          does: 'it hangs at a later tick, and claude ends its turn',
          first: async (at) => {
            at.putSkill('tide.log', LOOPED);
            await untilOnRecord(at, '"key":"time.wall"');
          },
          move: ENDS_ITS_TURN,
          exit: 2,
          says: ['tide.log on cron://PT1M · strike = 1 of 3', 'solve ='],
        },
        {
          does: 'claude ends its next turn',
          move: ENDS_ITS_TURN,
          exit: 0,
          says: [],
        },
        {
          does: 'they would stop it by hand',
          move: quarantine(
            ...['set', '--skill', 'tide.log', '--trigg', CRON],
            ...['--reason', 'the buoy is down'],
          ),
          exit: 0,
          says: ['would quarantine', 'use --mode apply'],
        },
        {
          does: 'they do',
          move: quarantine(
            ...['set', '--skill', 'tide.log', '--trigg', CRON],
            ...['--reason', 'the buoy is down', '--mode', 'apply'],
          ),
          exit: 0,
          says: ['the buoy is down'],
        },
        {
          does: 'a tick is refused, and they ask after it',
          first: (at) => untilOnRecord(at, '"cause":"quarantined"'),
          move: { type: ['get', CRON] },
          exit: 0,
          says: ['quarantined', 'the buoy is down', 'quarantine del'],
        },
      ],
    });
  });

  given('[case7] a skill by an event', () => {
    const SOCK = 'sock://tide.events';
    const repo = useRepo({
      slug: 'sock',
      skills: {
        'tide.log': 'cat >> events.log; echo "the event is noted"',
      },
      mech: [
        'skills:',
        '  tide.log: { budget: { time: { wall: PT10S } } }',
        'triggs:',
        '  sock:',
        `    - source: rhx get ${SOCK} --output echo`,
        '      filter: null',
        '      invoke: rhx tide.log',
      ],
    });
    walk({
      repo,
      steps: [
        {
          does: 'they run init',
          move: INIT,
          exit: 0,
          says: [SOCK, 'skill=tide.log · installed'],
        },
        {
          does: 'they send one, with its exid beside it',
          move: {
            type: [
              ...['set', SOCK, '--exid', 'buoy:1'],
              ...['--what', '{"kind":"tide","body":{"height":"2m"}}'],
            ],
          },
          exit: 2,
          says: ['put its exid in the event itself', '--help'],
        },
        {
          does: 'they send it as the hint says',
          move: {
            type: [
              ...['set', SOCK, '--what'],
              '{"exid":"buoy:1","kind":"tide","body":{"height":"2m"}}',
            ],
          },
          exit: 0,
          says: ['{"kept":"buoy:1"}'],
        },
        {
          does: 'they ask after it',
          first: (at) =>
            getUntilSoWithin(() =>
              JSON.stringify(at.getAllRecords()).includes(`"trigg":"${SOCK}"`),
            ),
          move: { type: ['get', SOCK, '--exid', 'buoy:1'] },
          exit: 0,
          says: ['buoy:1 · tide', 'served'],
        },
        {
          does: 'its role lets it go',
          first: puts(MECH_YML, ['skills: {}']),
          move: INIT,
          exit: 0,
          says: ['taken away, since its role declares it no more'],
        },
      ],
    });
  });

  given('[case8] a repo with a word of its own over its roles', () => {
    const repo = useRepo({
      slug: 'repo',
      skills: { 'wave.count': LOOPED, 'guard.reef': 'exit 0' },
      mech: [
        'triggs:',
        '  hook:',
        '    - source: hook://brain.onTool',
        "      filter: { what: 'Bash', when: before }",
        '      invoke: rhx guard.reef',
      ],
    });
    walk({
      repo,
      steps: [
        INIT_FINE,
        {
          ...INIT_FINE,
          does: 'it limits every skill',
          first: puts(BUDGET_YML, [
            'budget:',
            '  per:',
            '    maximum: { time: { wall: PT2S } }',
          ]),
        },
        {
          does: 'a skill with no budget hangs',
          move: { type: ['wave.count'] },
          exit: 201,
          says: ["this repo's maximum", BUDGET_YML],
        },
        {
          does: 'it forbids a trigg, and claude ends its turn',
          first: puts(BUDGET_YML, [
            'triggs:',
            '  hook:',
            '    - source: hook://brain.onTool',
            '      forbid: { reason: the lagoon is closed }',
          ]),
          move: ENDS_ITS_TURN,
          exit: 2,
          says: ['the lagoon is closed', 'solve = run rhx init'],
        },
        {
          does: 'they do as it says',
          move: INIT,
          exit: 0,
          says: ['1 hook left out', '1 deleted'],
        },
        {
          does: 'claude ends its turn again',
          move: ENDS_ITS_TURN,
          exit: 0,
          says: [],
        },
      ],
    });
  });

  given('[case9] a file that no one can read, and a dir that none may write in', () => {
    const SKILLS = [
      'skills:',
      '  wave.count: { budget: { time: { wall: PT2S } } }',
    ];
    const repo = useRepo({
      slug: 'broken',
      skills: { 'wave.count': LOOPED },
      mech: SKILLS,
    });
    walk({
      repo,
      steps: [
        INIT_FINE,
        {
          does: 'a brace is left out',
          first: puts(MECH_YML, [
            'skills:',
            '  wave.count: { budget: { time: { wall: PT2S }',
          ]),
          move: INIT,
          exit: 0,
          says: ['mech.yml:', 'meanwhile, what it last had'],
        },
        {
          does: 'claude ends its turn',
          move: ENDS_ITS_TURN,
          exit: 2,
          says: ['mech.yml:', 'meanwhile, what it last had'],
        },
        {
          does: 'an entry names a skill with a typo',
          first: puts(MECH_YML, [
            ...SKILLS,
            'triggs:',
            '  hook:',
            '    - source: hook://brain.onTool',
            "      filter: { what: 'Bash', when: before }",
            '      invoke: rhx wave.cuont',
          ]),
          move: INIT,
          exit: 0,
          says: ["did you mean 'wave.count'?"],
        },
        {
          does: 'the dir of its strikes may not be written in',
          first: (at) => {
            rmSync(join(at.gitroot, CACHE, 'skill=mech', 'quarantine'), {
              recursive: true,
              force: true,
            });
            chmodSync(join(at.gitroot, CACHE, 'skill=mech'), 0o555);
          },
          move: { type: ['wave.count'] },
          exit: 201,
          says: [
            'its strike could not be written',
            'make that dir one you may write in',
          ],
          saysNot: ['clear space'],
        },
        {
          does: 'it may be again, and claude ends its turn',
          first: (at) => {
            chmodSync(join(at.gitroot, CACHE, 'skill=mech'), 0o755);
            at.put(MECH_YML, SKILLS);
          },
          move: ENDS_ITS_TURN,
          exit: 0,
          says: ['a strike of wave.count could not be written'],
        },
      ],
    });
  });

  given('[case10] two worktrees of one person', () => {
    const MECH = ['skills:', '  wave.count: { budget: { time: { wall: PT3S } } }'];
    const made = useBeforeAll(async () => {
      const one = genTestRepoOfMechs({
        ...{ slug: 'mech-walks-one', skills: { 'wave.count': SOUND } },
        mech: MECH,
      });
      const peer = genTestRepoOfMechs({
        ...{ slug: 'mech-walks-peer', skills: { 'wave.count': SOUND } },
        ...{ mech: MECH, home: one.home },
      });
      const set = [
        ...['roles', 'mech', 'quarantine', 'set', '--skill', 'wave.count'],
        ...['--trigg', 'call', '--scope', 'grove', '--mode', 'apply'],
        ...['--reason', 'it counts twice'],
      ];
      await peer.rhx(['init']);
      return { one, peer, set: await one.rhx(set) };
    });
    afterAll(() => {
      made.one.teardown();
      made.peer.teardown();
    });

    when('[t0] in the first, they quarantine a skill across the grove', () => {
      then('it is set, and says how far it goes', () => {
        expect(made.set.exit).toEqual(0);
        expect(made.set.stdout).toContain('across the grove');
        expect(made.one.asPlain(made.set.stdout)).toMatchSnapshot();
      });
    });
    given('[case10.peer] the second of them', () => {
      walk({
        repo: () => made.peer,
        steps: [
          {
            does: 'its own is called',
            move: { type: ['wave.count'] },
            exit: 2,
            says: ['wave.count is quarantined', 'it counts twice'],
          },
          {
            does: 'they lift it here alone',
            move: {
              type: [
                ...['roles', 'mech', 'quarantine', 'del'],
                ...['--skill', 'wave.count', '--mode', 'apply'],
              ],
            },
            exit: 2,
            says: ['since a wider quarantine refuses it', '--scope grove'],
          },
          {
            does: 'they lift it as that says',
            move: {
              type: [
                ...['roles', 'mech', 'quarantine', 'del'],
                ...['--skill', 'wave.count', '--scope', 'grove'],
                ...['--mode', 'apply'],
              ],
            },
            exit: 0,
            says: ['lifted 1'],
          },
          {
            does: 'it is called again',
            move: { type: ['wave.count'] },
            exit: 0,
            says: ['12 waves counted'],
          },
        ],
      });
    });
  });
});
