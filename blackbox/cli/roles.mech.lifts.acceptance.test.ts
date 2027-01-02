import { MalfunctionError } from 'helpful-errors';
import { given, then, useBeforeAll, when } from 'test-fns';

import { endClonesBakedIn } from '@/blackbox/.test/infra/endClonesBakedIn';
import { setupRichStubBrainPath } from '@/blackbox/.test/infra/enrollCloneHarness';
import { genCpusBusy } from '@/blackbox/.test/infra/genCpusBusy';
import {
  type CliSaid,
  genTestRepoOfMechs,
} from '@/blackbox/.test/infra/genTestRepoOfMechs';
import {
  genTestRolePackage,
  type TestRoleOfPackage,
} from '@/blackbox/.test/infra/genTestRolePackage';
import { getUntilSoWithin } from '@/blackbox/.test/infra/getUntilSoWithin';
import { invokeRhachetCliBinary } from '@/blackbox/.test/infra/invokeRhachetCliBinary';
import { MECH_CACHE_DIR } from '@src/domain.objects/mech/MECH_CACHE_DIR';

import { mkdirSync, readdirSync, rmSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';

jest.setTimeout(420_000);

const CRON = 'cron://P1W';
const SOCK = 'sock://tide.events';
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

type Repo = ReturnType<typeof genTestRepoOfMechs>;

const pause = (ms: number): Promise<void> =>
  new Promise((done) => setTimeout(done, ms));

const isAlive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

/** what a command or an event said, on either stream */
const asWords = (said: CliSaid): string => `${said.stdout}${said.stderr}`;

/** each invocation of that skill on record, in order */
const getAllRunsOf = (repo: Repo, skill: string): Record<string, unknown>[] =>
  repo
    .getAllRecords()
    .filter(
      (one) =>
        one.kind === 'invocation' &&
        JSON.stringify(one.invoked).includes(`skill=${skill}"`),
    );

/** it is up till its own `go` file is there, and says its pid meanwhile; its last word is its number */
const STAND_BY = [
  'n="${@: -1}"',
  'echo $$ > "pid.$n"',
  'until [ -e "go.$n" ]; do sleep 0.05; done',
  'echo rested',
].join('\n');

/** it starts a server that no one waits for, or finds the one that is up */
const DOCK_UP = [
  '[ ! -e hang ] || sleep 60',
  'if [ -e dock.pid ] && kill -0 "$(cat dock.pid)" 2> /dev/null; then echo found; exit 0; fi',
  'setsid bash server.sh < /dev/null > /dev/null 2>&1 &',
  'echo $! > dock.pid',
  'echo started',
].join('\n');

/** a server with 30 MiB in memory, that says once it has them */
const SERVER = [
  'wax="$(head -c 30M /dev/zero | tr "\\0" x)"',
  'echo "${#wax}" > dock.full',
  'while :; do sleep 1; done',
];

const getDockPid = (repo: Repo): number => Number(repo.read('dock.pid').trim());

const asEnvOf = (repo: Repo): Record<string, string> => ({
  HOME: repo.home,
  PATH: repo.env.PATH ?? '',
});

/**
 * .what = what lifts a limit, and what doesn't: a higher budget, a crash, a lower width, a rebase, a typo, an upgrade
 * .why = each of these changes what binds while work is alive. none may end what it shouldn't, nor let go of what binds
 */
describe('roles.mech.lifts.acceptance', () => {
  given('[case1] a skill that three strikes quarantined', () => {
    const asMech = (wall: string): string[] => [
      'skills:',
      `  nap.short: { budget: { time: { wall: ${wall} } } }`,
      '  stand.by: { budget: { time: { wall: PT5M } } }',
      '  nap.long: { budget: { time: { wall: PT20S } } }',
    ];
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'mech-lifts-quarantine',
        skills: {
          'nap.short': 'sleep 1\necho napped',
          'stand.by': STAND_BY,
          'nap.long': 'echo up > long.up\nsleep 90',
        },
        mech: asMech('PT0.3S'),
      });
      for (const _ of [1, 2, 3]) await made.rhx(['nap.short']);
      return made;
    });
    afterAll(() => repo.teardown());

    when('[t0] its budget is raised past what it needs, with no del', () => {
      const said = useBeforeAll(async () => {
        repo.putMech(asMech('PT1M'));
        return {
          init: await repo.rhx(['init']),
          call: await repo.rhx(['nap.short']),
          get: await repo.rhx(['roles', 'mech', 'quarantine', 'get']),
        };
      });

      then('it stays quarantined', () => {
        expect(said.init.exit).toEqual(0);
        expect(said.call.exit).toEqual(2);
        expect(said.call.stdout).not.toContain('napped');
        expect(said.call.stderr).toContain('nap.short is quarantined');
        expect(repo.asPlain(said.call.stderr)).toMatchSnapshot();
        expect(said.get.stdout).toContain('1 quarantined');
      });
      then('and runs under the new one once it is lifted', async () => {
        const lift = await repo.rhx([
          ...['roles', 'mech', 'quarantine', 'del'],
          ...['--skill', 'nap.short', '--mode', 'apply'],
        ]);
        expect(lift.exit).toEqual(0);
        const call = await repo.rhx(['nap.short']);
        expect(call).toMatchObject({ exit: 0, stderr: '' });
        expect(call.stdout).toContain('napped');
      });
    });

    when('[t1] a skill is quarantined as one of it is alive', () => {
      const said = useBeforeAll(async () => {
        const alive = {
          sound: repo.rhx(['stand.by', '1']),
          hung: repo.rhx(['nap.long']),
        };
        await getUntilSoWithin(
          () => repo.read('pid.1') !== '' && repo.read('long.up') !== '',
        );
        const sets: CliSaid[] = [];
        for (const skill of ['stand.by', 'nap.long'])
          sets.push(
            await repo.rhx([
              ...['roles', 'mech', 'quarantine', 'set', '--skill', skill],
              ...['--reason', 'the lagoon is closed', '--mode', 'apply'],
            ]),
          );
        const next = await repo.rhx(['stand.by', '2']);
        repo.put('go.1', []);
        return {
          sets,
          next,
          sound: await alive.sound,
          hung: await alive.hung,
        };
      });

      then('the next one is refused', () => {
        for (const one of said.sets) expect(one.exit).toEqual(0);
        expect(said.next.exit).toEqual(2);
        expect(repo.read('pid.2')).toEqual('');
      });
      then('the one that is alive finishes', () => {
        expect(said.sound).toMatchObject({ exit: 0, stderr: '' });
        expect(said.sound.stdout).toContain('rested');
      });
      then('under its budget: one past its wall is ended by that', () => {
        expect(said.hung.exit).toEqual(201);
        expect(said.hung.stderr).toContain('time.wall PT20S');
      });
    });
  });

  given('[case2] skills with a width', () => {
    const asMech = (widthOfAside: number): string[] => [
      'skills:',
      "  stand.by: { budget: { proc: { width: 'TASK 4' } } }",
      `  stand.aside: { budget: { proc: { width: 'TASK ${widthOfAside}' } } }`,
    ];
    const repo = useBeforeAll(async () =>
      genTestRepoOfMechs({
        slug: 'mech-lifts-width',
        skills: { 'stand.by': STAND_BY, 'stand.aside': STAND_BY },
        mech: asMech(8),
      }),
    );
    afterAll(() => repo.teardown());
    const isUp = (n: number): boolean => repo.read(`pid.${n}`).trim() !== '';

    when('[t0] four are alive, and one crashes', () => {
      const said = useBeforeAll(async () => {
        const four = [1, 2, 3, 4].flatMap((n) => [
          repo.rhx(['stand.by', String(n)]),
        ]);
        await getUntilSoWithin(() => [1, 2, 3, 4].every(isUp));
        process.kill(Number(repo.read('pid.1').trim()), 'SIGKILL');
        const crashed = await four[0];
        const fifth = repo.rhx(['stand.by', '5']);
        await getUntilSoWithin(() => isUp(5));
        const sixth = await repo.rhx(['stand.by', '6']);
        for (const n of [2, 3, 4, 5]) repo.put(`go.${n}`, []);
        return {
          crashed,
          sixth,
          rest: await Promise.all([...four.slice(1), fifth]),
        };
      });

      then('a new one starts in its place', () => {
        expect(said.crashed?.exit).not.toEqual(0);
        const exits = said.rest.flatMap(({ exit }) => [exit]);
        expect(exits).toEqual([0, 0, 0, 0]);
      });
      then('and that was the one place it left', () => {
        expect(said.sixth.exit).toEqual(2);
        expect(said.sixth.stderr).toContain('proc.width');
        expect(repo.asPlain(said.sixth.stderr)).toMatchSnapshot();
        expect(isUp(6)).toEqual(false);
      });
    });

    when('[t1] a width goes from 8 to 4, with 2 of the 8 alive', () => {
      const said = useBeforeAll(async () => {
        const start = (n: number) => repo.rhx(['stand.aside', String(n)]);
        const eight = [11, 12, 13, 14, 15, 16, 17, 18];
        const calls = eight.flatMap((n) => [start(n)]);
        await getUntilSoWithin(() => eight.every(isUp));

        // any two may be the ones that are left, so not the first two
        for (const n of eight.slice(0, 6)) repo.put(`go.${n}`, []);
        await Promise.all(calls.slice(0, 6));
        repo.putMech(asMech(4));

        // two of them stay till `go`, so the first to end is the one with no place
        const news = [21, 22, 23];
        const three = news.flatMap((n) => [start(n)]);
        const first = await Promise.race(three);
        await getUntilSoWithin(() => news.filter(isUp).length === 2);
        const countUp = news.filter(isUp).length;
        for (const n of [17, 18, ...news]) repo.put(`go.${n}`, []);
        return {
          first,
          countUp,
          three: await Promise.all(three),
          left: await Promise.all(calls.slice(6)),
        };
      });

      then('of three new ones two start, and one is refused', () => {
        expect(said.first.exit).toEqual(2);
        expect(said.first.stderr).toContain('proc.width');
        expect(said.countUp).toEqual(2);
        const exits = said.three.flatMap(({ exit }) => [exit]);
        expect(exits.sort()).toEqual([0, 0, 2]);
      });
      then('the two that were alive go on to their end', () => {
        expect(said.left.flatMap(({ exit }) => [exit])).toEqual([0, 0]);
      });
    });
  });

  given('[case3] a cron, in a role with room for one at a time', () => {
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'mech-lifts-tick',
        skills: { 'tide.log': 'cat >> tides.log', 'stand.by': STAND_BY },
        mech: [
          "budget: { sum: { proc: { width: 'TASK 1' } } }",
          'triggs:',
          '  cron:',
          `    - source: rhx get ${CRON} --output echo`,
          '      invoke: rhx tide.log',
        ],
      });
      await made.rhx(['init']);
      return made;
    });
    afterAll(() => repo.teardown());

    /** the last tick that it has met, as its next wake reads it */
    const getTickLast = (): string => {
      const dir = join(MECH_CACHE_DIR, 'ticks');
      const [name = ''] = readdirSync(join(repo.gitroot, dir));
      return repo.read(join(dir, name)).trim();
    };

    when('[t0] its tick comes as that one place is taken', () => {
      const said = useBeforeAll(async () => {
        const call = repo.rhx(['stand.by', '1']);
        await getUntilSoWithin(() => repo.read('pid.1') !== '');
        repo.wakeWeekly({ weeks: 1, wait: 'till-it-ends' });
        const tick = getTickLast();
        repo.put('go.1', []);
        return { tick, call: await call };
      });

      then('it is refused, and on record, with no strike', () => {
        expect(said.call.exit).toEqual(0);
        expect(repo.read('tides.log')).toEqual('');
        expect(getAllRunsOf(repo, 'tide.log')).toMatchObject([
          {
            invoked: { trigg: CRON },
            outcome: { how: 'refused', cause: 'role-full' },
            strike: null,
          },
        ]);
      });
      then('it is not run later: that tick is met', async () => {
        // it is this week's, and not the one of a week ago that its wake was given
        const age = Date.now() - Date.parse(said.tick);
        expect(age).toBeGreaterThanOrEqual(0);
        expect(age).toBeLessThan(WEEK_MS);
        repo.wakeWeekly({ weeks: 0, wait: 'till-it-ends' });
        expect(getAllRunsOf(repo, 'tide.log')).toHaveLength(1);
        expect(repo.read('tides.log')).toEqual('');
      });
    });

    when('[t1] its next tick comes, with that place free', () => {
      then('it runs', () => {
        repo.wakeWeekly({ weeks: 1, wait: 'till-it-ends' });
        expect(getAllRunsOf(repo, 'tide.log').at(-1)).toMatchObject({
          outcome: { how: 'ended', exit: 0 },
        });
        expect(repo.read('tides.log')).toContain('"kind":"tick"');
      });
    });
  });

  given('[case4] a skill with a disk budget, that enrolls a clone', () => {
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'mech-lifts-enroll',
        skills: {
          'crew.up':
            './node_modules/.bin/rhx enroll claude --async 2>&1\necho "it said $?"',
        },
        // rhx itself writes a few MiB in there, of its own code made ready
        mech: [
          'skills:',
          "  crew.up: { budget: { iron: { disk: { size: 'MiB 64' } } } }",
        ],
      });
      /**
       * .mock = the claude on the PATH, a stub that stays up and takes a prompt
       * .why = a real one costs credit on each run, and what is asked here is what rhachet does around it
       * .real = clone.realbrain and hooks.dispatch.mech.realbrain, both acceptance suites beside this one
       */
      made.env.PATH = setupRichStubBrainPath({ dir: made.gitroot });
      await made.rhx(['init']);
      return made;
    });
    afterAll(() => {
      endClonesBakedIn({ repoDir: repo.gitroot, env: asEnvOf(repo) });
      repo.teardown();
    });

    when('[t0] it is called', () => {
      then('that enroll exits 2, and names the fix', async () => {
        const said = await repo.rhx(['crew.up']);
        expect(said).toMatchObject({ exit: 0, stderr: '' });
        expect(said.stdout).toContain('it said 2\n');
        expect(said.stdout).toContain('ConstraintError');
        expect(said.stdout).toContain('iron.disk');
        expect(said.stdout).toContain(
          'enroll it before, or from a skill with no disk key',
        );
        expect(repo.asPlain(said.stdout)).toMatchSnapshot();
      });
      then('one by hand is enrolled all the same', async () => {
        const said = await repo.rhx([
          ...['enroll', 'claude', '--async', '--output', 'json'],
        ]);
        expect(said.exit).toEqual(0);
        expect(said.stdout).toContain('"serial"');
      });
    });
  });

  given('[case5] skills that reach their wall at a slow pace', () => {
    const scene = useBeforeAll(async () => {
      const load = genCpusBusy();
      const skills = { 'burn.on': 'while :; do :; done' };
      return {
        load,
        rated: genTestRepoOfMechs({
          slug: 'mech-lifts-pace',
          skills,
          mech: [
            'skills:',
            "  burn.on: { budget: { time: { wall: PT3S }, iron: { cpu: { rate: 'CORE 0.25' } } } }",
          ],
        }),
        crowded: genTestRepoOfMechs({
          slug: 'mech-lifts-crowd',
          skills,
          mech: ['skills:', '  burn.on: { budget: { time: { wall: PT4S } } }'],
          cpus: load.cpus,
        }),
      };
    });
    afterAll(() => {
      scene.load.end();
      scene.rated.teardown();
      scene.crowded.teardown();
    });

    when('[t0] its own rate slows it', () => {
      const said = useBeforeAll(async () => scene.rated.rhx(['burn.on']));

      then('it is struck on time.wall, never on the rate', () => {
        expect(said.exit).toEqual(201);
        expect(getAllRunsOf(scene.rated, 'burn.on')).toMatchObject([
          {
            outcome: { how: 'cancelled', cause: 'time.wall' },
            strike: { key: 'time.wall' },
          },
        ]);
      });
      then('the message says how long it was slowed, and by what', () => {
        expect(said.stderr).toContain('time.wall PT3S');
        const [, slowed = ''] =
          / · slowed (\S+)s by its own iron\.cpu\.rate/.exec(said.stderr) ?? [];
        expect(Number(slowed)).toBeGreaterThan(0);

        // how long it was slowed, and waited for a cpu, is by the box at hand
        const plain = scene.rated
          .asPlain(said.stderr)
          .replace(/ · queued \S+/g, '')
          .replace(/ · slowed \S+s by/g, ' · slowed <span> by');
        expect(plain).toMatchSnapshot();
      });
    });

    when('[t1] a box at work on more than it can do slows it', () => {
      const said = useBeforeAll(async () => scene.crowded.rhx(['burn.on']));

      then('the verdict is as on an idle box', () => {
        expect(said.exit).toEqual(201);
        expect(said.stderr).toContain('strike = 1 of 3');
      });
      then('the message says how long it waited for a cpu', () => {
        const [, queued = ''] = / · queued (\S+)/.exec(said.stderr) ?? [];
        expect(Number.parseFloat(queued)).toBeGreaterThan(0);
        expect(said.stderr).not.toContain('slowed');
      });
    });
  });

  given('[case6] a checkout that stands on an older commit', () => {
    const MECH = [
      'skills:',
      '  dock.up: { keeper: { reason: boats tie up at it } }',
      'triggs:',
      '  cron:',
      `    - source: rhx get ${CRON} --output echo`,
      '      invoke: rhx tide.log',
      '  sock:',
      `    - source: rhx get ${SOCK} --output echo`,
      '      filter: null',
      '      invoke: rhx tide.log',
    ];

    /** a commit on its way through: none of those, and a cron that this branch took out */
    const MECH_MIDWAY = [
      'triggs:',
      '  cron:',
      '    - source: rhx get cron://P1D --output echo',
      '      invoke: rhx sail.log',
    ];
    const scene = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'mech-lifts-rebase',
        skills: {
          'dock.up': DOCK_UP,
          'tide.log': 'cat >> tides.log',
          'sail.log': 'cat >> sails.log',
        },
        mech: MECH,
      });
      made.put('server.sh', SERVER);
      /**
       * .mock = the claude on the PATH, a stub that stays up and takes a prompt
       * .why = a real one costs credit on each run, and what is asked here is what rhachet does around it
       * .real = clone.realbrain and hooks.dispatch.mech.realbrain, both acceptance suites beside this one
       */
      made.env.PATH = setupRichStubBrainPath({ dir: made.gitroot });
      expect((await made.rhx(['init'])).exit).toEqual(0);
      const up = await made.rhx(['dock.up']);
      expect(up).toMatchObject({ exit: 0, stderr: '' });
      return {
        repo: made,
        units: made.getAllUnits(),
        pid: getDockPid(made),
        rebase: join(made.gitroot, '.git', 'rebase-merge'),
      };
    });
    afterAll(() => {
      const { repo } = scene;
      endClonesBakedIn({ repoDir: repo.gitroot, env: asEnvOf(repo) });
      if (isAlive(scene.pid)) process.kill(scene.pid, 'SIGKILL');
      repo.teardown();
    });
    const send = (exid: string): Promise<CliSaid> =>
      scene.repo.rhx([
        ...['set', SOCK, '--what', JSON.stringify({ exid, body: null })],
      ]);
    const countEvents = (): number =>
      scene.repo.read('tides.log').split('"exid":"gh:').length - 1;
    const expectAsItWas = (): void => {
      expect(scene.repo.getAllUnits()).toEqual(scene.units);
      expect(isAlive(scene.pid)).toEqual(true);
    };

    when('[t0] an event is sent, and a clone enrolls and exits there', () => {
      then('the event is kept, and all that is out of view stays', async () => {
        const { repo } = scene;
        expect(scene.units).toHaveLength(4);
        rmSync(join(repo.gitroot, '.agent/repo=.this/role=any/mech.yml'));
        const sent = await send('gh:1');
        expect(sent.exit).toEqual(0);
        expect(sent.stdout).toContain('{"kept":"gh:1"}');
        const enrolled = await repo.rhx([
          ...['enroll', 'claude', '--async', '--output', 'json'],
        ]);
        expect(enrolled.exit).toEqual(0);
        const [, serial = ''] =
          /"serial":\s*"([0-9a-f-]{36})"/.exec(enrolled.stdout) ?? [];
        expectAsItWas();
        const exited = await repo.rhx([
          ...['clone', 'say', `@:${serial}`, '--what', '/exit'],
        ]);
        expect(exited.exit).toEqual(0);

        // what an exit would take away goes a moment after it
        await pause(5000);
        expectAsItWas();
        expect(countEvents()).toEqual(0);
      });
    });

    when('[t1] git is amid a rebase, and an init runs', () => {
      const said = useBeforeAll(async () => {
        mkdirSync(scene.rebase);
        scene.repo.putMech(MECH_MIDWAY);
        return {
          init: await scene.repo.rhx(['init']),
          stop: await scene.repo.fire('Stop'),
        };
      });

      then('it exits 0, and takes naught away', () => {
        expect(said.init.exit).toEqual(0);
        expectAsItWas();
      });
      then('one branch says what git is at, how many it left, and what is to be done', () => {
        // the cron's own line ends in the same words, so the branch is told by its glyph
        const [branch = ''] =
          /^ *└─ git is amid a rebase\n(?:.*\n){3}/m.exec(said.init.stdout) ?? [];
        expect(branch).toContain('3 that this commit has not are left as they are');
        expect(branch).toContain('1 not installed yet');
        expect(branch).toContain('once it is over, rhx init takes away');
        expect(scene.repo.asPlain(branch)).toMatchSnapshot();
      });
      then('no stop asks for an init', () => {
        expect(said.stop.exit).toEqual(0);
        expect(asWords(said.stop)).not.toContain('rhx init');
      });
    });

    when('[t2] it is back on a commit that has them', () => {
      then('each is as it was, with no init', async () => {
        const { repo } = scene;
        rmSync(scene.rebase, { recursive: true });
        repo.putMech(MECH);
        expectAsItWas();
        repo.wakeWeekly({ weeks: 1, wait: 'till-it-ends' });
        expect(repo.read('tides.log')).toContain('"kind":"tick"');
        const found = await repo.rhx(['dock.up']);
        expect(found).toMatchObject({ exit: 0, stderr: '' });
        expect(found.stdout).toContain('found');
        expect(getDockPid(repo)).toEqual(scene.pid);
      });
      then('the next event has the kept one served too', async () => {
        expect((await send('gh:2')).exit).toEqual(0);
        await getUntilSoWithin(() => countEvents() === 2);
        expect(scene.repo.read('tides.log')).toContain('"exid":"gh:1"');
        expect(scene.repo.read('sails.log')).toEqual('');
      });
    });

    when('[t3] it is a plain checkout of that older one, and an init runs', () => {
      then('what that commit has not is gone', async () => {
        const { repo } = scene;
        repo.putMech(['skills: {}']);
        const said = await repo.rhx(['init']);
        expect(said.exit).toEqual(0);
        expect(said.stdout).not.toContain('git is amid');
        expect(repo.getAllUnits()).toEqual([]);
        await getUntilSoWithin(() => !isAlive(scene.pid));
      });
    });
  });

  given('[case7] a keeper on a hook that the repo limits lower', () => {
    const DOCK = '.agent/repo=.this/role=dock';
    const REASON = 'boats tie up at it';
    const MECH = [
      'skills:',
      '  dock.up:',
      `    keeper: { reason: ${REASON} }`,
      "    budget: { time: { wall: PT1M }, iron: { ram: { size: 'MiB 200' } } }",
      'triggs:',
      '  hook:',
      '    - source: hook://brain.onStop',
      '      filter: null',
      '      invoke: rhx dock.up',
      '    - source: hook://brain.onTool',
      '      filter: { what: Bash, when: before }',
      '      invoke: rhx guard.tide',
    ];
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'mech-lifts-keeper',
        skills: { 'say.hello': 'echo hello' },
        mech: ['skills: {}'],
      });
      made.putRole(DOCK, {
        skills: {
          'dock.up': DOCK_UP,
          'guard.tide': [
            'case "$(cat)" in',
            '  *swim*) echo "no swim today" >&2; exit 2 ;;',
            '  *capsize*) kill -9 $$ ;;',
            'esac',
            'exit 0',
          ].join('\n'),
        },
        mech: MECH,
      });
      made.put('server.sh', SERVER);
      made.put('.agent/budget.mech.yml', [
        'triggs:',
        '  hook:',
        '    - source: hook://brain.onStop',
        "      budget: { time: { wall: PT5S }, iron: { ram: { size: 'MiB 16' } } }",
      ]);
      /**
       * .mock = the claude on the PATH, a stub that stays up and takes a prompt
       * .why = a real one costs credit on each run, and what is asked here is what rhachet does around it
       * .real = clone.realbrain and hooks.dispatch.mech.realbrain, both acceptance suites beside this one
       */
      made.env.PATH = setupRichStubBrainPath({ dir: made.gitroot });
      expect((await made.rhx(['init'])).exit).toEqual(0);
      await made.fire('Stop');
      await getUntilSoWithin(() => made.read('dock.full') !== '');
      return made;
    });
    afterAll(() => {
      endClonesBakedIn({ repoDir: repo.gitroot, env: asEnvOf(repo) });
      const pid = getDockPid(repo);
      if (pid > 0 && isAlive(pid)) process.kill(pid, 'SIGKILL');
      repo.teardown();
    });
    const call = async (command: string): Promise<CliSaid> =>
      repo.fire('PreToolUse', {
        tool_name: 'Bash',
        tool_input: { command },
      });

    /** the guard denies one word, and a crash of its own denies too */
    const expectGuarded = async (): Promise<void> => {
      const denied = await call('swim');
      expect(denied.exit).toEqual(2);
      expect(denied.stderr).toContain('no swim today');
      expect((await call('capsize')).exit).toEqual(2);
      expect((await call('pwd')).exit).toEqual(0);
    };

    when('[t0] that hook had it start its server', () => {
      then('the server is up with more ram than that limit', async () => {
        expect(isAlive(getDockPid(repo))).toEqual(true);
        const seen = await repo.rhx(['roles', 'skills', 'keepers', 'get']);
        expect(seen.exit).toEqual(0);
        const [, used = ''] = /ram MiB ([\d.]+) of 200/.exec(seen.stdout) ?? [];
        expect(Number(used)).toBeGreaterThan(16);
      });
    });

    when('[t1] an invocation of it hangs on that hook', () => {
      then("the limit's time ends it, and the server is up yet", async () => {
        const pid = getDockPid(repo);
        repo.put('hang', []);
        await repo.fire('Stop');
        const getAllEnded = (): Record<string, unknown>[] =>
          getAllRunsOf(repo, 'dock.up').filter((one) =>
            JSON.stringify(one.outcome).includes('"cancelled"'),
          );
        await getUntilSoWithin(() => getAllEnded().length === 1);
        rmSync(join(repo.gitroot, 'hang'));
        expect(getAllEnded()).toMatchObject([
          { outcome: { cause: 'time.wall' }, strike: { key: 'time.wall' } },
        ]);
        expect(JSON.stringify(getAllEnded())).toContain('hook://brain.onStop');
        expect(isAlive(pid)).toEqual(true);
        expect(getDockPid(repo)).toEqual(pid);
      });
    });

    when('[t2] a clone boots, and one stops a turn', () => {
      then('each names it, with its reason and what it uses', async () => {
        const boot = await repo.fire('SessionStart', { source: 'startup' });
        expect(boot.exit).toEqual(0);
        const stop = await repo.fire('Stop');
        for (const said of [boot, stop]) {
          expect(asWords(said)).toContain(REASON);
          expect(asWords(said)).toMatch(/ram MiB [\d.]+ of 200/);
        }
      });
    });

    when('[t3] its role can no more be read', () => {
      const said = useBeforeAll(async () => {
        const pid = getDockPid(repo);
        await expectGuarded();
        repo.put(join(DOCK, 'mech.yml'), ['triggs: [']);
        return { pid, init: await repo.rhx(['init']) };
      });

      then('an init names the fault, and says what binds', () => {
        expect(said.init.exit).toEqual(0);
        expect(said.init.stdout).toContain('role=dock/mech.yml');
        expect(said.init.stdout).toContain('what it last had');
        expect(repo.asPlain(said.init.stdout)).toMatchSnapshot();
      });
      then('its guard denies as before', () => expectGuarded());
      then('its server is up, and one more call is not struck', async () => {
        expect(isAlive(said.pid)).toEqual(true);
        const found = await repo.rhx(['dock.up']);
        expect(found.exit).toEqual(0);
        expect(found.stdout).toContain('found');
        expect(getAllRunsOf(repo, 'dock.up').at(-1)).toMatchObject({
          outcome: { how: 'ended', exit: 0 },
          strike: null,
        });
      });
      then('all of that is so once a clone is enrolled', async () => {
        const enrolled = await repo.rhx([
          ...['enroll', 'claude', '--async', '--output', 'json'],
        ]);
        expect(enrolled.exit).toEqual(0);
        await expectGuarded();
        expect(isAlive(said.pid)).toEqual(true);
        expect(getDockPid(repo)).toEqual(said.pid);
      });
    });

    when('[t4] its role is gone', () => {
      then('the next init ends the server, and none comes back', async () => {
        const pid = getDockPid(repo);
        rmSync(join(repo.gitroot, DOCK), { recursive: true });
        const said = await repo.rhx(['init']);
        expect(said.exit).toEqual(0);
        expect(said.stdout).toContain("1 keeper's box taken away");
        await getUntilSoWithin(() => !isAlive(pid));
        await pause(3000);
        expect(getDockPid(repo)).toEqual(pid);
        const seen = await repo.rhx(['roles', 'skills', 'keepers', 'get']);
        expect(seen.stdout).not.toContain('dock.up');
      });
    });
  });

  given('[case8] a package whose next version has a cron and a sock', () => {
    const PACKAGE = 'rhachet-roles-surfschool';
    const SURFER: TestRoleOfPackage = {
      slug: 'surfer',
      files: {
        'boot.yml': [
          ...['budget:', '  tokens: 5000'],
          ...['briefs:', '  say:', '    - briefs/tides.md', ''],
        ].join('\n'),
        'briefs/tides.md': 'read the tide first\n',
        'skills/tide.log.sh': '#!/usr/bin/env bash\ncat >> tides.log\n',
      },
      build: { mech: { budget: { time: { wall: 'PT1M' } } } },
    };
    const SURFER_NEXT: TestRoleOfPackage = {
      ...SURFER,
      build: {
        mech: {
          budget: { time: { wall: 'PT1M' } },
          triggs: {
            cron: [
              {
                source: `rhx get ${CRON} --output echo`,
                invoke: 'rhx tide.log',
              },
            ],
            sock: [
              {
                source: `rhx get ${SOCK} --output echo`,
                filter: null,
                invoke: 'rhx tide.log',
              },
            ],
          },
        },
      },
    };

    /** build a version of it, as its author would, and have it in this repo's node_modules */
    const setPackage = (repo: Repo, role: TestRoleOfPackage): void => {
      const built = genTestRolePackage({
        slug: 'mech-lifts-package',
        roles: [role],
      });
      const said = invokeRhachetCliBinary({
        args: ['repo', 'introspect'],
        cwd: built.path,
      });
      if (said.status !== 0)
        throw new MalfunctionError('its build went badly', {
          stderr: said.stderr,
        });
      const place = join(repo.gitroot, 'node_modules', PACKAGE);
      rmSync(place, { force: true });
      symlinkSync(built.path, place);
    };
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'mech-lifts-upgrade',
        skills: {},
        mech: ['triggs: {}'],
      });

      // a linked package is one that no upgrade asks a registry for
      made.put('package.json', [
        JSON.stringify({
          name: 'surfshop',
          devDependencies: {
            'rhachet-brains-anthropic': '*',
            [PACKAGE]: 'link:../surfschool',
          },
        }),
      ]);
      setPackage(made, SURFER);
      expect((await made.rhx(['init', '--roles', 'surfer'])).exit).toEqual(0);
      return made;
    });
    afterAll(() => repo.teardown());

    when('[t0] it is there, and `rhx upgrade` runs, with no init', () => {
      then('the upgrade itself installs both', async () => {
        expect(repo.getAllUnits()).toEqual([]);
        setPackage(repo, SURFER_NEXT);
        const said = await repo.rhx([
          ...['upgrade', '--roles', 'surfschool/surfer', '--which', 'local'],
        ]);
        expect(said.exit).toEqual(0);
        expect(said.stdout).toContain(CRON);
        expect(said.stdout).toContain(SOCK);
        const kinds = repo
          .getAllUnits()
          .flatMap((name) => [name.split('.').at(-1)]);
        expect(kinds.sort()).toEqual([
          ...['service', 'service', 'socket', 'timer'],
        ]);
      });
    });
  });
});
