import { given, then, useBeforeAll, when } from 'test-fns';

import { endClonesBakedIn } from '@/blackbox/.test/infra/endClonesBakedIn';
import { setupRichStubBrainPath } from '@/blackbox/.test/infra/enrollCloneHarness';
import { genTestRepoOfMechs } from '@/blackbox/.test/infra/genTestRepoOfMechs';
import { getUntilSoWithin } from '@/blackbox/.test/infra/getUntilSoWithin';
import { setActorsYml } from '@/blackbox/.test/infra/setActorsYml';
import { setMechInvocationAged } from '@/blackbox/.test/infra/setMechInvocationAged';

import { renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';

jest.setTimeout(420_000);

const CRON = 'cron://P1W';
const SOCK = 'sock://tide.events';
const MECH_YML = '.agent/repo=.this/role=any/mech.yml';
const TIDE = 'skill://repo=.this/role=any/skill=tide.log';

/** it notes what it was handed, says so, and never ends while a file `hang` is there */
const TIDE_LOG = [
  'cat >> tides.log',
  'echo "the tide is noted"',
  '[ ! -e hang ] || sleep 60',
].join('\n');

/** one skill on a cron, a sock, and a hook */
const MECH = [
  'skills:',
  '  tide.log: { budget: { time: { wall: PT4S } } }',
  'triggs:',
  '  hook:',
  '    - source: hook://brain.onStop',
  '      filter: null',
  '      invoke: rhx tide.log',
  '  cron:',
  `    - source: rhx get ${CRON} --output echo`,
  '      invoke: rhx tide.log',
  '  sock:',
  `    - source: rhx get ${SOCK} --output echo`,
  '      filter: null',
  '      invoke: rhx tide.log',
];

type Repo = ReturnType<typeof genTestRepoOfMechs>;

/** how each invocation of a skill by a trigg's kind went, in order. a hook of rhachet's own is no skill */
const getAllRuns = (repo: Repo, kind: string): Record<string, unknown>[] =>
  repo.getAllRecords().filter((one) => {
    const invoked = JSON.stringify(one.invoked ?? null);
    return (
      one.kind === 'invocation' &&
      invoked.includes('"skill":"skill://') &&
      invoked.includes(`"trigg":"${kind}`)
    );
  });

/** what an init says of the mechs: its last block */
const asMechsSaid = (repo: Repo, stdout: string): string =>
  repo.asPlain(stdout.slice(stdout.indexOf('🔧 init')));

/** why ticks were missed, and how many */
const getAllMissed = (repo: Repo): string[] =>
  repo
    .getAllRecords()
    .flatMap((one) =>
      one.kind === 'ticks-missed' ? [`${one.cause} ${one.missed}`] : [],
    );

/**
 * .what = a skill that runs by the clock, from its install to the day its role lets it go
 * .why = no one sits at a tick. so that it ran, once, and what became of it, has to be told by what is on the box
 */
describe('roles.triggs.crons.acceptance', () => {
  given('[case1] a skill on a cron, and on a sock and a hook too', () => {
    const repo = useBeforeAll(async () =>
      genTestRepoOfMechs({
        slug: 'triggs-crons',
        skills: { 'tide.log': TIDE_LOG },
        mech: MECH,
      }),
    );
    afterAll(() => repo.teardown());

    when('[t0] no init has run', () => {
      then('no unit is there', () => {
        expect(repo.getAllUnits()).toEqual([]);
      });
    });

    when('[t1] an init does, and then one more', () => {
      const said = useBeforeAll(async () => {
        const first = await repo.rhx(['init', '--hooks']);
        const units = repo.getAllUnits();
        const second = await repo.rhx(['init', '--hooks']);
        return { first, units, second };
      });

      then('each is installed once, and it says so', () => {
        expect(said.first.exit).toEqual(0);
        expect(said.first.stdout).toContain(CRON);
        expect(said.first.stdout).toContain(SOCK);
        const kinds = said.units.flatMap((name) => [name.split('.').at(-1)]);
        expect(kinds.sort()).toEqual([
          ...['service', 'service', 'socket', 'timer'],
        ]);
        expect(asMechsSaid(repo, said.first.stdout)).toMatchSnapshot();
      });
      then('the second changes naught', () => {
        expect(said.second.exit).toEqual(0);
        expect(repo.getAllUnits()).toEqual(said.units);
      });
      then('its skill waits for its first tick', () => {
        repo.wakeWeekly({ weeks: 0, wait: 'till-it-ends' });
        expect(repo.read('tides.log')).toEqual('');
        expect(getAllRuns(repo, 'cron')).toEqual([]);
      });
    });

    when('[t2] its week is over', () => {
      then('its skill runs once, and reads the tick', () => {
        repo.wakeWeekly({ weeks: 1, wait: 'till-it-ends' });
        expect(repo.read('tides.log')).toMatch(
          /^\{"exid":"\d{4}-\d\d-\d\dT[^"]+Z","kind":"tick","body":null\}\n$/,
        );
        expect(getAllRuns(repo, 'cron')).toMatchObject([
          {
            invoked: { skill: TIDE, trigg: CRON, invoke: 'rhx tide.log' },
            outcome: { how: 'ended', exit: 0 },
            strike: null,
          },
        ]);
      });
      then('a wake more of that same tick runs naught', () => {
        repo.wakeWeekly({ weeks: 0, wait: 'till-it-ends' });
        expect(getAllRuns(repo, 'cron')).toHaveLength(1);
        expect(getAllMissed(repo)).toEqual([]);
      });
    });

    when('[t3] it is asked how it goes', () => {
      then('its ticks, its last invocation, and what that wrote', async () => {
        const said = await repo.rhx(['get', CRON]);
        expect(said.exit).toEqual(0);
        expect(said.stdout).toContain('next tick = ');
        expect(repo.asPlain(said.stdout)).toMatchSnapshot();

        const [, slug = ''] = /--invocation (\S+)/.exec(said.stdout) ?? [];
        const words = await repo.rhx([
          ...['roles', 'mech', 'ledger', '--invocation', slug],
        ]);
        expect(words.exit).toEqual(0);
        expect(words.stdout).toContain('the tide is noted');
      });
      then('its line can be had by hand, as its skill reads it', async () => {
        const said = await repo.rhx(['get', CRON, '--output', 'echo']);
        expect(`${said.stdout.trim()}\n`).toEqual(repo.read('tides.log'));
      });
    });

    when('[t4] the box slept through four of them', () => {
      then('it runs once, and the rest are on record', () => {
        repo.wakeWeekly({ weeks: 4, wait: 'till-it-ends' });
        expect(getAllRuns(repo, 'cron')).toHaveLength(2);
        expect(getAllMissed(repo)).toEqual(['no-wake 3']);
      });
    });

    when('[t5] what its role says can’t be read for a while', () => {
      then('it runs naught, its unit stays, and then it runs', () => {
        const units = repo.getAllUnits();
        const path = join(repo.gitroot, MECH_YML);
        renameSync(path, `${path}.aside`);
        repo.wakeWeekly({ weeks: 2, wait: 'till-it-ends' });
        expect(getAllRuns(repo, 'cron')).toHaveLength(2);
        expect(repo.getAllUnits()).toEqual(units);
        renameSync(`${path}.aside`, path);
        repo.wakeWeekly({ weeks: 1, wait: 'till-it-ends' });
        expect(getAllRuns(repo, 'cron')).toHaveLength(3);
      });
    });

    when('[t6] it hangs, three times', () => {
      const said = useBeforeAll(async () => {
        repo.put('hang', []);
        for (const _ of [1, 2, 3])
          repo.wakeWeekly({ weeks: 1, wait: 'till-it-ends' });
        repo.wakeWeekly({ weeks: 1, wait: 'till-it-ends' });
        rmSync(join(repo.gitroot, 'hang'));
        return { runs: getAllRuns(repo, 'cron').slice(3) };
      });

      then('each is ended and struck, and the next tick is refused', () => {
        expect(said.runs).toHaveLength(4);
        for (const run of said.runs.slice(0, 3))
          expect(run).toMatchObject({
            outcome: { how: 'cancelled', cause: 'time.wall' },
            strike: { key: 'time.wall' },
          });
        expect(said.runs[3]).toMatchObject({
          outcome: { how: 'refused', cause: 'quarantined' },
          strike: null,
        });
      });
      then('it is quarantined on its cron, and get says so', async () => {
        const listed = await repo.rhx(['roles', 'mech', 'quarantine', 'get']);
        expect(listed.stdout).toContain('1 quarantined');
        const seen = await repo.rhx(['get', CRON]);
        expect(seen.stdout).toContain('quarantined');
        expect(seen.stdout).toContain('3 strikes in 3w');
        expect(repo.asPlain(seen.stdout)).toMatchSnapshot();
      });
      then('its hook, its sock, and a hand still run it', async () => {
        // the stop is refused by the word of that cron, and not by its own hook
        const stop = await repo.fire('Stop');
        expect(stop.exit).toEqual(2);
        expect(stop.stderr).toContain(CRON);
        expect(getAllRuns(repo, 'hook')).toMatchObject([
          { outcome: { how: 'ended', exit: 0 } },
        ]);
        const sent = await repo.rhx([
          ...['set', SOCK, '--what', '{"exid":"tide:1","body":null}'],
        ]);
        expect(sent).toMatchObject({ exit: 0, stderr: '' });
        await getUntilSoWithin(() => getAllRuns(repo, 'sock').length === 1);
        expect(getAllRuns(repo, 'sock')).toMatchObject([
          { outcome: { how: 'ended', exit: 0 } },
        ]);
        expect((await repo.rhx(['tide.log'])).exit).toEqual(0);
      });
    });

    when('[t7] it is lifted', () => {
      then('the next tick runs', async () => {
        const lift = await repo.rhx([
          ...['roles', 'mech', 'quarantine', 'del', '--skill', 'tide.log'],
          ...['--trigg', CRON, '--mode', 'apply'],
        ]);
        expect(lift.exit).toEqual(0);
        repo.wakeWeekly({ weeks: 1, wait: 'till-it-ends' });
        expect(getAllRuns(repo, 'cron').at(-1)).toMatchObject({
          outcome: { how: 'ended', exit: 0 },
        });
      });
    });

    when('[t8] no skill is at work', () => {
      then('no process of this worktree is alive', async () => {
        await getUntilSoWithin(() => repo.getAllProcesses().length === 0);
        expect(repo.getAllProcesses()).toEqual([]);
      });
    });

    when('[t9] its role has it no more', () => {
      then('an init takes each unit away, and says so', async () => {
        repo.putMech(MECH.slice(0, MECH.indexOf('triggs:')));
        const said = await repo.rhx(['init', '--hooks']);
        expect(said.exit).toEqual(0);
        expect(said.stdout).toContain(CRON);
        expect(asMechsSaid(repo, said.stdout)).toMatchSnapshot();
        expect(repo.getAllUnits()).toEqual([]);
      });
    });
  });

  given('[case2] a cron that runs each minute, by its own timer', () => {
    const EACH = 'cron://PT1M';
    const repo = useBeforeAll(async () =>
      genTestRepoOfMechs({
        slug: 'triggs-crons-timer',
        skills: {
          'tide.log': 'cat >> tides.log\nuntil [ -e go ]; do sleep 0.1; done',
        },
        mech: [
          'triggs:',
          '  cron:',
          `    - source: rhx get ${EACH} --output echo`,
          '      invoke: rhx tide.log',
        ],
      }),
    );
    afterAll(() => repo.teardown());

    when('[t0] its first tick comes', () => {
      then('its skill is at it, with no one there to call it', async () => {
        const init = await repo.rhx(['init']);
        expect(init.exit).toEqual(0);
        await getUntilSoWithin(() => repo.read('tides.log') !== '', 'PT150S');
        const said = await repo.rhx(['get', EACH]);
        expect(said.stdout).toContain('alive since');
        expect(repo.asPlain(said.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] a tick comes as that one is alive', () => {
      then('no second one starts, and it is on record as missed', async () => {
        // past the next minute, and a little more
        const next = Math.floor(Date.now() / 60_000 + 1) * 60_000 + 1000;
        await getUntilSoWithin(() => Date.now() > next, 'PT90S');
        repo.put('go', []);
        await getUntilSoWithin(() => getAllMissed(repo).length > 0);
        expect(getAllMissed(repo)).toEqual(['last-invocation-alive 1']);
        expect(getAllRuns(repo, 'cron')).toHaveLength(1);
        expect(repo.read('tides.log').trim().split('\n')).toHaveLength(1);
      });
    });
  });

  given('[case3] a role that one clone alone has', () => {
    const CREW = '.agent/repo=.this/role=crew';
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'triggs-crons-clone',
        skills: { 'tide.log': TIDE_LOG },
        mech: [
          'triggs:',
          '  cron:',
          `    - source: rhx get ${CRON} --output echo`,
          '      invoke: rhx tide.log',
        ],
      });
      made.putRole(CREW, {
        skills: { 'sail.log': 'cat > /dev/null\necho afloat >> sails.log' },
        mech: [
          'triggs:',
          '  cron:',
          `    - source: rhx get ${CRON} --output echo`,
          '      invoke: rhx sail.log',
        ],
      });
      setActorsYml({
        dir: made.gitroot,
        lines: [
          "ambient: '@shore'",
          'actor:',
          '  - slug: shore',
          '    brain: claude',
          '    roles: [.this/any]',
          '  - slug: crew',
          '    brain: claude',
          '    roles: [.this/any, .this/crew]',
          '',
        ],
      });
      /**
       * .mock = the claude on the PATH, a stub that stays up and takes a prompt
       * .why = a real one costs credit on each run, and what is asked here is what rhachet does around it
       * .real = clone.realbrain and hooks.dispatch.mech.realbrain, both acceptance suites beside this one
       */
      made.env.PATH = setupRichStubBrainPath({ dir: made.gitroot });
      return made;
    });
    const asEnv = (): Record<string, string> => ({
      HOME: repo.home,
      PATH: repo.env.PATH ?? '',
    });
    afterAll(() => {
      endClonesBakedIn({ repoDir: repo.gitroot, env: asEnv() });
      repo.teardown();
    });
    const getTimers = (): string[] =>
      repo.getAllUnits().filter((name) => name.endsWith('.timer'));

    when('[t0] an init runs with no such clone up', () => {
      then('the cron of the ambient role alone is there', async () => {
        const said = await repo.rhx(['init']);
        expect(said).toMatchObject({ exit: 0, stderr: '' });
        expect(getTimers()).toHaveLength(1);
      });
    });

    when('[t1] one is enrolled', () => {
      const serial = useBeforeAll(async () => {
        const said = await repo.rhx([
          ...['enroll', '@crew', '--async', '--output', 'json'],
        ]);
        expect(said.exit).toEqual(0);
        const [, found = ''] =
          /"serial":\s*"([0-9a-f-]{36})"/.exec(said.stdout) ?? [];
        return { found };
      });

      then('its cron is there soon after, and it ticks', async () => {
        await getUntilSoWithin(() => getTimers().length === 2);
        repo.wakeWeekly({
          weeks: 1,
          wait: 'till-it-ends',
          skill: 'sail.log',
        });
        expect(repo.read('sails.log')).toEqual('afloat\n');
      });
      then('it goes as that clone does, and its peer stays', async () => {
        const said = await repo.rhx([
          ...['clone', 'say', `@:${serial.found}`, '--what', '/exit'],
        ]);
        expect(said.exit).toEqual(0);
        await getUntilSoWithin(() => getTimers().length === 1);
        repo.wakeWeekly({ weeks: 1, wait: 'till-it-ends', skill: 'tide.log' });
        expect(repo.read('tides.log')).not.toEqual('');
      });
    });
  });

  given('[case4] a cron whose skill has no wall, and hangs', () => {
    const asMech = (skills: string[]): string[] => [
      ...skills,
      ...MECH.slice(MECH.indexOf('triggs:')),
    ];
    const asWall = (wall: string): string[] => [
      'skills:',
      `  tide.log: { budget: { time: { wall: ${wall} } } }`,
    ];
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'triggs-crons-hang',
        skills: { 'tide.log': TIDE_LOG },
        mech: asMech([]),
      });
      await made.rhx(['init']);
      made.put('hang', []);
      made.wakeWeekly({ weeks: 1, wait: 'naught' });
      await getUntilSoWithin(() => made.read('tides.log') !== '');
      return made;
    });
    afterAll(() => repo.teardown());

    when('[t0] a wall is written that it is not past yet, and an init runs', () => {
      then('the init says when it ends, and it goes on', async () => {
        repo.putMech(asMech(asWall('PT10M')));
        const said = await repo.rhx(['init']);
        expect(said.exit).toEqual(0);
        expect(said.stdout).toContain('1 invocation ends by itself');
        expect(said.stdout).toContain('time.wall = PT10M');
        expect(getAllRuns(repo, 'cron')).toEqual([]);
      });
    });

    when('[t1] that wall is made one it is past', () => {
      then('the init ends it, with no strike', async () => {
        // it is up already, so a second from now it is older than that wall, on however fast a box
        const past = Date.now() + 1000;
        await getUntilSoWithin(() => Date.now() > past);
        repo.putMech(asMech(asWall('PT1S')));
        const said = await repo.rhx(['init']);
        expect(said.exit).toEqual(0);
        expect(said.stdout).toContain('1 invocation ended, past the time.wall');
        await getUntilSoWithin(() => getAllRuns(repo, 'cron').length === 1);
        expect(getAllRuns(repo, 'cron')).toMatchObject([
          { outcome: { how: 'cancelled' }, strike: null },
        ]);
        await getUntilSoWithin(() => repo.getAllProcesses().length === 0);
      });
    });

    when('[t2] its next tick comes', () => {
      then('it is under that wall from its start, and is struck', () => {
        repo.wakeWeekly({ weeks: 1, wait: 'till-it-ends' });
        expect(getAllRuns(repo, 'cron').at(-1)).toMatchObject({
          outcome: { how: 'cancelled' },
          strike: { key: 'time.wall' },
        });
      });
    });
  });

  given('[case5] a cron whose skill has no wall, and hangs for weeks', () => {
    const triggs = MECH.slice(MECH.indexOf('triggs:'));
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'triggs-crons-hang-told',
        skills: { 'tide.log': TIDE_LOG },
        mech: triggs,
      });
      await made.rhx(['init']);
      made.put('hang', []);
      made.wakeWeekly({ weeks: 1, wait: 'naught' });
      await getUntilSoWithin(() => made.read('tides.log') !== '');

      // that one hangs on. the hook at each stop below is the same skill, and isn't to
      rmSync(join(made.gitroot, 'hang'));
      return made;
    });
    afterAll(() => repo.teardown());
    const stop = (session: string) =>
      repo.fire('Stop', {
        session_id: `e1a7c0de-0000-4000-8000-${session}`,
        stop_hook_active: false,
      });

    when('[t0] no tick has met it yet', () => {
      then('a stop tells naught of it', async () => {
        const said = await stop('000000000031');
        expect(said).toMatchObject({ exit: 0, stderr: '' });
      });
    });

    when('[t1] two ticks came as it was alive', () => {
      then('a stop is refused with it, and how to end it', async () => {
        setMechInvocationAged({
          ...{ gitroot: repo.gitroot, trigg: CRON },
          by: 'P14D',
        });
        const said = await stop('000000000032');
        expect(said.exit).toEqual(2);
        expect(said.stderr).toContain('no time.wall');
        expect(said.stderr).toContain('2 ticks went by with no invocation');
        expect(
          repo
            .asPlain(said.stderr)
            .replace(/· [\dwdhms. ]+ so far/g, '· <age> so far')
            .replace(/\b[0-9a-f]{8}-\d+-\d+\b/g, '<slug>'),
        ).toMatchSnapshot();
      });
    });

    when('[t2] what it says to do is done', () => {
      then('it is ended, and no stop tells of it', async () => {
        repo.putMech([
          'skills:',
          '  tide.log: { budget: { time: { wall: PT10S } } }',
          ...triggs,
        ]);
        const init = await repo.rhx(['init']);
        expect(init.stdout).toContain('1 invocation ended, past the time.wall');
        await getUntilSoWithin(() => getAllRuns(repo, 'cron').length === 1);
        const said = await stop('000000000033');
        expect(said).toMatchObject({ exit: 0, stderr: '' });
      });
    });
  });

  given('[case6] a cron that three strikes quarantined', () => {
    const DAILY = 'cron://P1D';
    const asMech = (cron: string): string[] => [
      ...MECH.slice(0, MECH.indexOf('  hook:')),
      '  cron:',
      `    - source: rhx get ${cron} --output echo`,
      '      invoke: rhx tide.log',
    ];
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'triggs-crons-period',
        skills: { 'tide.log': TIDE_LOG },
        mech: asMech(CRON),
      });
      await made.rhx(['init']);
      made.put('hang', []);
      for (const _ of [1, 2, 3])
        made.wakeWeekly({ weeks: 1, wait: 'till-it-ends' });
      rmSync(join(made.gitroot, 'hang'));
      return made;
    });
    afterAll(() => repo.teardown());

    when('[t0] its period is edited, and an init runs', () => {
      then('it runs on the new one, with no strike there', async () => {
        repo.putMech(asMech(DAILY));
        expect((await repo.rhx(['init'])).exit).toEqual(0);
        repo.wakeWeekly({ weeks: 1, wait: 'till-it-ends', period: 'P1D' });
        expect(getAllRuns(repo, DAILY)).toMatchObject([
          { outcome: { how: 'ended', exit: 0 }, strike: null },
        ]);
        const seen = await repo.rhx(['get', DAILY]);
        expect(seen.stdout).not.toContain('quarantined');
      });
      then('the old one is listed, and no stop speaks of it', async () => {
        const listed = await repo.rhx(['roles', 'mech', 'quarantine', 'get']);
        expect(listed.stdout).toContain('1 quarantined');
        expect(listed.stdout).toContain(CRON);
        const said = await repo.fire('Stop', {
          session_id: 'e1a7c0de-0000-4000-8000-000000000041',
          stop_hook_active: false,
        });
        expect(said).toMatchObject({ exit: 0, stderr: '' });
      });
    });

    when('[t1] the old period is back, with no del between', () => {
      then('it is refused there still', async () => {
        repo.putMech(asMech(CRON));
        expect((await repo.rhx(['init'])).exit).toEqual(0);
        repo.wakeWeekly({ weeks: 1, wait: 'till-it-ends' });
        expect(getAllRuns(repo, CRON).at(-1)).toMatchObject({
          outcome: { how: 'refused', cause: 'quarantined' },
          strike: null,
        });
      });
    });
  });
});
