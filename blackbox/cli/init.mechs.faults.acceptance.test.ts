import { given, then, useBeforeAll, when } from 'test-fns';

import { endClonesBakedIn } from '@/blackbox/.test/infra/endClonesBakedIn';
import { setupRichStubBrainPath } from '@/blackbox/.test/infra/enrollCloneHarness';
import {
  type CliSaid,
  genTestRepoOfMechs,
} from '@/blackbox/.test/infra/genTestRepoOfMechs';
import { setActorsYml } from '@/blackbox/.test/infra/setActorsYml';

import { mkdirSync, rmSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';

jest.setTimeout(420_000);

const CRON = 'cron://P1W';
const SOCK = 'sock://tide.events';
const CREW = '.agent/repo=.this/role=crew';
const BUDGET = '.agent/budget.mech.yml';

const asBashCall = (command: string) => ({
  tool_name: 'Bash',
  tool_input: { command },
});

/** a guard that denies one word, and has its own reason */
const asGuard = (word: string): string =>
  `grep -q "${word}" && { echo "no ${word} today" >&2; exit 2; }\nexit 0`;

const asHook = (input: { skill: string; filter?: string }): string[] => [
  '    - source: hook://brain.onTool',
  `      filter: ${input.filter ?? '{ what: Bash, when: before }'}`,
  `      invoke: rhx ${input.skill}`,
];

const asCron = (invoke: string): string[] => [
  `    - source: rhx get ${CRON} --output echo`,
  `      invoke: ${invoke}`,
];

const asSock = (): string[] => [
  `    - source: rhx get ${SOCK} --output echo`,
  '      filter: null',
  '      invoke: rhx tide.log',
];

/** a guard, a cron, and a sock, with no fault */
const SOUND = [
  'triggs:',
  '  hook:',
  ...asHook({ skill: 'guard.tide' }),
  '  cron:',
  ...asCron('rhx tide.log'),
  '  sock:',
  ...asSock(),
];

/** a value, a keeper, a header, a filter, and a call, each with a fault of its own */
const FAULTS = [
  'skills:',
  '  tide.log: { budget: { time: { wall: soon } } }',
  '  dock.up: { keeper: {} }',
  'trigs: {}',
  'triggs:',
  '  hook:',
  ...asHook({ skill: 'guard.tide', filter: "{ what: '(', when: before }" }),
  '  cron:',
  ...asCron('rhx tide.log | cat'),
  '  sock:',
  ...asSock(),
];

const SKILLS = {
  'tide.log': 'cat >> tides.log',
  'dock.up': 'exit 0',
  'guard.tide': asGuard('swim'),
};

type Repo = ReturnType<typeof genTestRepoOfMechs>;

/** a turn's first stop, or a later one of that same turn */
const stop = (repo: Repo, at: 'first' | 'later'): Promise<CliSaid> =>
  repo.fire('Stop', {
    session_id: 'e1a7c0de-0000-4000-8000-000000000001',
    stop_hook_active: at === 'later',
  });

/** what a stop said, on either stream: a refusal is on stderr, or in a json on stdout */
const asWords = (said: CliSaid): string => `${said.stdout}${said.stderr}`;

/** whether that stop was refused, in either of the two forms claude reads */
const isRefused = (said: CliSaid): boolean =>
  said.exit === 2 || said.stdout.includes('"decision":"block"');

const getAllKinds = (repo: Repo): string[] =>
  [
    ...new Set(
      repo.getAllUnits().flatMap((name) => [name.split('.').at(-1) ?? '']),
    ),
  ].filter((kind) => kind !== 'service');

/**
 * .what = faults of every kind a role may have, and what an init, an enroll, a stop, and a guard do amid them
 * .why = whoever is to fix a fault has to be enrolled first. so none may stop that, and none may go unsaid
 */
describe('init.mechs.faults.acceptance', () => {
  given('[case1] a role with a fault of each kind, and more beside it', () => {
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'mechs-faults',
        skills: SKILLS,
        mech: SOUND,
      });
      made.putRole(CREW, {
        skills: { 'guard.crew': asGuard('sail') },
        mech: ['triggs:', '  hook:', ...asHook({ skill: 'guard.crew' })],
      });
      /**
       * .mock = the claude on the PATH, a stub that stays up and takes a prompt
       * .why = a real one costs credit on each run, and what is asked here is what rhachet does around it
       * .real = clone.realbrain and hooks.dispatch.mech.realbrain, both acceptance suites beside this one
       */
      made.env.PATH = setupRichStubBrainPath({ dir: made.gitroot });
      const init = await made.rhx(['init']);
      return { ...made, init };
    });
    const asEnv = (): Record<string, string> => ({
      HOME: repo.home,
      PATH: repo.env.PATH ?? '',
    });
    const isDenied = async (word: string): Promise<boolean> =>
      (await repo.fire('PreToolUse', asBashCall(word))).stderr.includes(
        `no ${word} today`,
      );
    afterAll(() => {
      endClonesBakedIn({ repoDir: repo.gitroot, env: asEnv() });
      repo.teardown();
    });

    when('[t0] there is no fault yet', () => {
      then('a bare init installs all of it', async () => {
        expect(repo.init.exit).toEqual(0);
        expect(getAllKinds(repo).sort()).toEqual(['socket', 'timer']);
        expect(await isDenied('swim')).toEqual(true);
        expect(await isDenied('sail')).toEqual(true);
      });
      then('a stop has no word of ours', async () => {
        const said = await stop(repo, 'first');
        expect(said.exit).toEqual(0);
        expect(asWords(said)).toEqual('');
      });
    });

    when('[t1] each fault is there at once, and an init runs', () => {
      const said = useBeforeAll(async () => {
        repo.putMech(FAULTS);
        repo.put(join(CREW, 'mech.yml'), ['triggs: [']);
        repo.put(BUDGET, ['budget: [']);
        mkdirSync(join(repo.gitroot, '.agent', 'repo=surfschool'));
        symlinkSync(
          join('..', '..', 'node_modules', 'gone', 'role=surfer'),
          join(repo.gitroot, '.agent', 'repo=surfschool', 'role=surfer'),
        );
        return {
          init: await repo.rhx(['init']),
          asInstall: await repo.rhx(['init', '--hooks']),
        };
      });

      then('it exits 0, and names each, with what binds meanwhile', () => {
        expect(said.init.exit).toEqual(0);
        for (const word of [
          'time.wall',
          'dock.up',
          'trigs',
          'hook://brain.onTool',
          CRON,
          'role=crew/mech.yml',
          BUDGET,
          'surfschool/surfer',
          'rhachet-roles-surfschool is not installed here',
          'pnpm install',
        ])
          expect(said.init.stdout).toContain(word);
        expect(said.init.stdout).not.toContain('Require stack');
        expect(repo.asPlain(said.init.stdout)).toMatchSnapshot();
      });
      then('an install that still says --hooks exits 0 too', () => {
        expect(said.asInstall.exit).toEqual(0);
        expect(said.asInstall.stdout).toContain('no longer needed');
      });
      then('each guard still denies', async () => {
        expect(await isDenied('swim')).toEqual(true);
        expect(await isDenied('sail')).toEqual(true);
      });
      then('its cron and its sock stay, and what is sound runs', async () => {
        expect(getAllKinds(repo).sort()).toEqual(['socket', 'timer']);
        expect((await repo.rhx(['tide.log'])).exit).toEqual(0);
      });
      then('a brain is enrolled', async () => {
        const enrolled = await repo.rhx([
          ...['enroll', 'claude', '--async', '--output', 'json'],
        ]);
        expect(enrolled.exit).toEqual(0);
        expect(enrolled.stdout).toContain('"serial"');
      });
      then('its boot exits 0', async () => {
        expect((await repo.fire('SessionStart')).exit).toEqual(0);
      });
    });

    when('[t2] a turn stops amid them', () => {
      const said = useBeforeAll(async () => ({
        first: await stop(repo, 'first'),
        second: await stop(repo, 'later'),
      }));

      then('it is refused once, with each fault that is ours to fix', () => {
        expect(isRefused(said.first)).toEqual(true);
        for (const word of ['time.wall', 'trigs', 'role=crew/mech.yml', BUDGET])
          expect(asWords(said.first)).toContain(word);
        expect(repo.asPlain(asWords(said.first))).toMatchSnapshot();
      });
      then('and no second time', () => {
        expect(isRefused(said.second)).toEqual(false);
      });
    });

    when('[t3] all are fixed', () => {
      then('an init is silent of them, and so is the next stop', async () => {
        repo.putMech(SOUND);
        repo.put(join(CREW, 'mech.yml'), [
          ...['triggs:', '  hook:', ...asHook({ skill: 'guard.crew' })],
        ]);
        rmSync(join(repo.gitroot, BUDGET));
        rmSync(join(repo.gitroot, '.agent', 'repo=surfschool'), {
          recursive: true,
        });
        const init = await repo.rhx(['init']);
        expect(init.exit).toEqual(0);
        expect(init.stdout).not.toContain('fault');
        const said = await stop(repo, 'first');
        expect(isRefused(said)).toEqual(false);
        expect(asWords(said)).toEqual('');
        expect(await isDenied('swim')).toEqual(true);
      });
    });
  });

  given('[case2] a cron whose fault is fixed amid a turn', () => {
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'mechs-faults-turn',
        skills: SKILLS,
        mech: ['triggs:', '  cron:', ...asCron('rhx tide.log | cat')],
      });
      await made.rhx(['init']);
      return made;
    });
    afterAll(() => repo.teardown());

    when('[t0] it was never sound here', () => {
      then('it is not installed, and a stop says why', async () => {
        expect(repo.getAllUnits()).toEqual([]);
        const said = await stop(repo, 'first');
        expect(isRefused(said)).toEqual(true);
        expect(asWords(said)).toContain(CRON);
        expect(asWords(said)).toContain('meanwhile, it is not installed');
        expect(asWords(said)).not.toContain('what it last had');
        expect(repo.asPlain(asWords(said))).toMatchSnapshot();
      });
    });

    when('[t1] it is fixed, with no init', () => {
      then('the next stop of that turn asks for one', async () => {
        repo.putMech(['triggs:', '  cron:', ...asCron('rhx tide.log')]);
        const said = await stop(repo, 'later');
        expect(isRefused(said)).toEqual(true);
        expect(asWords(said)).toContain('rhx init');
        expect(repo.asPlain(asWords(said))).toMatchSnapshot();
      });
      then('and an init installs it', async () => {
        await repo.rhx(['init']);
        expect(getAllKinds(repo)).toEqual(['timer']);
        expect(isRefused(await stop(repo, 'later'))).toEqual(false);
      });
    });
  });

  given('[case3] a person who leaves kinds out', () => {
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'mechs-left-out',
        skills: SKILLS,
        mech: SOUND,
      });
      await made.rhx(['init']);
      return made;
    });
    afterAll(() => repo.teardown());

    when('[t0] crons are, and a bare init follows', () => {
      const said = useBeforeAll(async () => {
        const named = await repo.rhx(['init', '--mechs', '-crons']);
        return { named, bare: await repo.rhx(['init']) };
      });

      then('none is back, each init says so, and a stop is silent', async () => {
        expect(getAllKinds(repo)).toEqual(['socket']);
        expect(said.bare.exit).toEqual(0);
        expect(said.bare.stdout).toContain('crons left out, on purpose');
        expect(repo.asPlain(said.named.stdout)).toMatchSnapshot('named');
        expect(repo.asPlain(said.bare.stdout)).toMatchSnapshot('bare');
        expect(asWords(await stop(repo, 'first'))).toEqual('');
      });
    });

    when('[t1] socks are too', () => {
      then('neither is there, and it names both', async () => {
        const said = await repo.rhx(['init', '--mechs', '-socks']);
        expect(said.exit).toEqual(0);
        expect(getAllKinds(repo)).toEqual([]);
        expect(said.stdout).toContain('crons left out, on purpose');
        expect(said.stdout).toContain('socks left out, on purpose');
        expect(repo.asPlain(said.stdout)).toMatchSnapshot();
      });
    });

    when('[t2] each is named again', () => {
      then('each is back', async () => {
        const crons = await repo.rhx(['init', '--mechs', 'crons']);
        expect(getAllKinds(repo)).toEqual(['timer']);
        const socks = await repo.rhx(['init', '--mechs', 'socks']);
        expect(getAllKinds(repo).sort()).toEqual(['socket', 'timer']);
        expect(repo.asPlain(crons.stdout)).toMatchSnapshot();
        expect(repo.asPlain(socks.stdout)).toMatchSnapshot();
      });
    });

    when('[t3] hooks are', () => {
      then('they stay, the rest is done, and one line says why', async () => {
        const said = await repo.rhx(['init', '--mechs', '-hooks']);
        expect(said.exit).toEqual(0);
        expect(said.stdout).toContain('hooks stay');
        expect(repo.asPlain(said.stdout)).toMatchSnapshot();
        const call = await repo.fire('PreToolUse', asBashCall('swim'));
        expect(call.exit).toEqual(2);
      });
    });

    when('[t4] a kind is misspelled', () => {
      then('it is refused, with each kind there is, and no unit moves', async () => {
        const units = repo.getAllUnits();
        const said = await repo.rhx(['init', '--mechs', 'crns']);
        expect(said.exit).toEqual(2);
        expect(said.stderr).toContain('hooks, crons, socks');
        expect(repo.getAllUnits()).toEqual(units);
        expect(repo.asPlain(said.stderr)).toMatchSnapshot();
      });
    });
  });

  given('[case4] a repo that forbids triggs of its roles', () => {
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'mechs-forbidden',
        skills: SKILLS,
        mech: SOUND,
      });
      await made.rhx(['init']);
      made.put(BUDGET, [
        'triggs:',
        '  hook:',
        '    - source: hook://brain.onTool',
        '      forbid: { reason: the lagoon is closed }',
        '  cron:',
        `    - source: ${CRON}`,
        '      forbid: { reason: the lagoon is closed }',
      ]);
      return made;
    });
    afterAll(() => repo.teardown());

    when('[t0] no init has run since', () => {
      then('a stop asks for it, with the reason', async () => {
        const said = await stop(repo, 'first');
        expect(isRefused(said)).toEqual(true);
        expect(asWords(said)).toContain('the lagoon is closed');
        expect(asWords(said)).toContain('rhx init');
        expect(repo.asPlain(asWords(said))).toMatchSnapshot();
      });
    });

    when('[t1] one has', () => {
      const said = useBeforeAll(async () => repo.rhx(['init']));

      then('neither is installed, and the guard is named', async () => {
        expect(said.exit).toEqual(0);
        expect(getAllKinds(repo)).toEqual(['socket']);
        expect(said.stdout).toContain('guard.tide');
        expect(said.stdout).toContain('forbids it here');
        expect(said.stdout).not.toContain('declares it no more');
        expect(repo.asPlain(said.stdout)).toMatchSnapshot();
        expect(isRefused(await stop(repo, 'first'))).toEqual(false);
      });
    });

    when('[t2] it forbids them no more', () => {
      then('an init has both back', async () => {
        rmSync(join(repo.gitroot, BUDGET));
        const said = await repo.rhx(['init']);
        expect(said.exit).toEqual(0);
        expect(repo.asPlain(said.stdout)).toMatchSnapshot();
        expect(getAllKinds(repo).sort()).toEqual(['socket', 'timer']);
        const call = await repo.fire('PreToolUse', asBashCall('swim'));
        expect(call.exit).toEqual(2);
      });
    });
  });

  given('[case5] two actors, and a fault in the role of one', () => {
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'mechs-faults-actors',
        skills: SKILLS,
        mech: SOUND,
      });
      made.putRole(CREW, {
        skills: { 'guard.crew': asGuard('sail') },
        mech: ['triggs:', '  hook:', ...asHook({ skill: 'guard.crew' })],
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
      await made.rhx(['init']);
      made.putMech(FAULTS);
      made.put(join(CREW, 'mech.yml'), ['triggs: [']);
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

    when('[t0] an init runs', () => {
      then('it exits 0, and the guard of the ambient one denies', async () => {
        const said = await repo.rhx(['init']);
        expect(said.exit).toEqual(0);
        expect(said.stdout).toContain('role=crew/mech.yml');
        expect(repo.asPlain(said.stdout)).toMatchSnapshot();
        const call = await repo.fire('PreToolUse', asBashCall('swim'));
        expect(call.exit).toEqual(2);
      });
    });

    when('[t1] each actor is enrolled', () => {
      then('each brain is up', async () => {
        for (const actor of ['@shore', '@crew']) {
          const said = await repo.rhx([
            ...['enroll', actor, '--async', '--output', 'json'],
          ]);
          expect(said.exit).toEqual(0);
          expect(said.stdout).toContain('"serial"');
        }
      });
    });

    when('[t2] `actors.yml` itself has a typo', () => {
      const said = useBeforeAll(async () => {
        const units = repo.getAllUnits();
        repo.put(join('.agent', 'actors.yml'), ['actor: [']);
        return { units, first: await stop(repo, 'first') };
      });

      then('a stop names the file, and the one cure for it', () => {
        expect(isRefused(said.first)).toEqual(true);
        expect(asWords(said.first)).toContain('.agent/actors.yml');
        expect(asWords(said.first)).toContain('rhx init');
        expect(repo.asPlain(asWords(said.first))).toMatchSnapshot();
      });
      then('what was installed stays', () => {
        expect(repo.getAllUnits()).toEqual(said.units);
        expect(said.units.length).toBeGreaterThan(0);
      });
    });
  });
});
