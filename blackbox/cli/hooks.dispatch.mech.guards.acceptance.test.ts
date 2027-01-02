import { given, then, useBeforeAll, when } from 'test-fns';

import { asBashCall } from '@/blackbox/.test/infra/asBashCall';
import { asGuard } from '@/blackbox/.test/infra/asGuard';
import { asTriggOfEachTool } from '@/blackbox/.test/infra/asTriggOfEachTool';
import { asTriggOfStop } from '@/blackbox/.test/infra/asTriggOfStop';
import { asWords } from '@/blackbox/.test/infra/asWords';
import {
  type CliSaid,
  genTestRepoOfMechs,
} from '@/blackbox/.test/infra/genTestRepoOfMechs';
import { isRefused } from '@/blackbox/.test/infra/isRefused';
import { genTestRolePackage } from '@/blackbox/.test/infra/genTestRolePackage';
import { getUntilSoWithin } from '@/blackbox/.test/infra/getUntilSoWithin';

import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

jest.setTimeout(240_000);

const CRON = 'cron://P1W';
const ROLE = '.agent/repo=.this/role=any';
const PACKAGE = 'rhachet-roles-surfschool';

/** a trigg of a cron that comes by hand alone */
const asTriggOfCron = (skill: string): string[] => [
  `    - source: rhx get ${CRON} --output echo`,
  `      invoke: rhx ${skill}`,
];

type Repo = ReturnType<typeof genTestRepoOfMechs>;

/** one bash call, as claude asks of it */
const call = (repo: Repo, command: string): Promise<CliSaid> =>
  repo.fire('PreToolUse', asBashCall(command));

/** the first stop of a turn */
const stop = (repo: Repo): Promise<CliSaid> =>
  repo.fire('Stop', {
    session_id: 'e1a7c0de-0000-4000-8000-000000000007',
    stop_hook_active: false,
  });

/** a build of the package, with one role; gets where it is */
const genPackage = (of: {
  version: string;
  role: 'surfer' | 'diver';
  mech: string[] | null;
}): string => {
  const { path } = genTestRolePackage({
    slug: 'mech-guards-package',
    roles: [
      {
        slug: of.role,
        files: {
          'boot.yml': 'briefs:\n  say:\n    - briefs/tides.md\n',
          'briefs/tides.md': 'read the tide first\n',
          'skills/guard.reef.sh': `#!/usr/bin/env bash\n${asGuard('swim')}\n`,
          ...(of.mech ? { 'mech.yml': `${of.mech.join('\n')}\n` } : {}),
        },
        build: {},
      },
    ],
  });

  // by its real path, since a move of a link to it would leave it where it is
  const dir = realpathSync(path);
  const at = `roles/${of.role}`;
  writeFileSync(
    join(dir, 'rhachet.repo.yml'),
    [
      'slug: surfschool',
      'readme: readme.md',
      'roles:',
      `  - slug: ${of.role}`,
      `    readme: ${at}/readme.md`,
      '    briefs:',
      `      dirs: ${at}/briefs`,
      '    skills:',
      `      dirs: ${at}/skills`,
      `    boot: ${at}/boot.yml`,
      ...(of.mech ? [`    mech: ${at}/mech.yml`] : []),
      '',
    ].join('\n'),
  );
  writeFileSync(
    join(dir, 'package.json'),
    JSON.stringify({ name: PACKAGE, version: of.version, main: 'index.js' }),
  );
  return dir;
};

/** that build takes the place of the one before, in one step */
const setInstalled = (of: {
  repo: Repo;
  version: string;
  dir: string;
}): void => {
  const modules = join(of.repo.gitroot, 'node_modules');

  // each version stays, as in a package manager's own dir, and so the teardown finds it
  symlinkSync(of.dir, join(modules, `.${PACKAGE}@${of.version}`));
  symlinkSync(of.dir, join(modules, 'next'));
  renameSync(join(modules, 'next'), join(modules, PACKAGE));
};

/** what this repo asks for */
const putPackageJson = (repo: Repo, asks: 'package' | 'no-package'): void =>
  repo.put('package.json', [
    JSON.stringify({
      name: 'surfshop',
      devDependencies: {
        'rhachet-brains-anthropic': '*',
        ...(asks === 'package' ? { [PACKAGE]: '1.0.0' } : {}),
      },
    }),
  ]);

const MECH_OF_SURFER = [
  'triggs:',
  '  hook:',
  ...asTriggOfEachTool('rhx guard.reef'),
];

/** a repo with a guard of its own, which denies `sail`, and one of a package, which denies `swim` */
const genRepoWithPackage = async (slug: string) => {
  const made = genTestRepoOfMechs({
    slug,
    skills: { 'guard.own': asGuard('sail') },
    mech: ['triggs:', '  hook:', ...asTriggOfEachTool('rhx guard.own')],
  });
  const dir = genPackage({
    ...{ version: '1.0.0', role: 'surfer', mech: MECH_OF_SURFER },
  });
  setInstalled({ repo: made, version: '1.0.0', dir });
  putPackageJson(made, 'package');
  const named = await made.rhx(['init', '--roles', 'surfer']);
  const bare = await made.rhx(['init']);
  const setAway = (): void => renameSync(dir, `${dir}.away`);
  const setBack = (): void => {
    if (existsSync(`${dir}.away`)) renameSync(`${dir}.away`, dir);
  };
  return {
    ...made,
    exits: [named.exit, bare.exit],
    setAway,
    setBack,
    teardown: (): void => {
      setBack();
      made.teardown();
    },
  };
};

/**
 * .what = a guard, or a stop hook, whose repo has changed under it since the last init
 * .why = files move, packages go, and calls are edited with no init after. whatever was changed, a guard denies or
 *   judges, and never lets a call through unjudged; and what takes it out, or puts it back, passes
 */
describe('hooks.dispatch.mech.guards.acceptance', () => {
  given('[case1] a guard whose file is moved, and whose call is edited', () => {
    const asMech = (invoke: string): string[] => [
      'skills:',
      '  guard.reef: { budget: { time: { wall: PT3S } } }',
      'triggs:',
      '  hook:',
      ...asTriggOfEachTool(invoke),
    ];
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'mech-guards-moved',
        skills: { 'guard.reef': asGuard('swim') },
        mech: asMech('rhx guard.reef'),
      });
      const init = await made.rhx(['init']);
      return { ...made, init };
    });
    afterAll(() => repo.teardown());

    when('[t0] its file goes to another dir of its role, with no init', () => {
      const setSkill = (does: string): void =>
        repo.putSkill('reef/guard.reef', does);
      useBeforeAll(async () => {
        const skills = join(repo.gitroot, ROLE, 'skills');
        mkdirSync(join(skills, 'reef'));
        renameSync(
          join(skills, 'guard.reef.sh'),
          join(skills, 'reef', 'guard.reef.sh'),
        );
        return {};
      });

      then('it judges as before', async () => {
        expect(repo.init.exit).toEqual(0);
        expect((await call(repo, 'pwd')).exit).toEqual(0);
        const denied = await call(repo, 'swim');
        expect(denied.exit).toEqual(2);
        expect(denied.stderr).toContain('no swim today');
      });
      then('its own budget still ends it, and the call is denied', async () => {
        setSkill('sleep 60');
        const denied = await call(repo, 'pwd');
        expect(denied.exit).toEqual(2);
        expect(denied.stderr).toContain('guard gave no verdict');
        expect(denied.stderr).toContain('went past its budget, `time.wall`');

        // the call is answered first, and its record is written a moment after
        const getAllEnded = (): Record<string, unknown>[] =>
          repo
            .getAllRecords()
            .filter((one) => JSON.stringify(one).includes('"cancelled"'));
        await getUntilSoWithin(() => getAllEnded().length > 0);
        expect(getAllEnded()).toMatchObject([
          {
            invoked: { skill: 'skill://repo=.this/role=any/skill=guard.reef' },
            outcome: { how: 'cancelled', cause: 'time.wall' },
          },
        ]);
      });
      then('it is put back, and an init is silent of it', async () => {
        const skills = join(repo.gitroot, ROLE, 'skills');
        rmSync(join(skills, 'reef'), { recursive: true });
        repo.putSkill('guard.reef', asGuard('swim'));
        expect((await repo.rhx(['init'])).exit).toEqual(0);
        expect((await call(repo, 'pwd')).exit).toEqual(0);
      });
    });

    // git gives another worktree what is committed, and naught of what an init writes beside it
    for (const [index, where] of (
      ['here', 'in a worktree that no init has run in'] as const
    ).entries())
      when(`[t${index + 1}] its call is edited, with no init after, ${where}`, () => {
        const at = useBeforeAll(async (): Promise<{ tree: Repo }> => {
          if (where === 'here') return { tree: repo };
          const made = genTestRepoOfMechs({
            slug: 'mech-guards-worktree',
            skills: { 'guard.reef': asGuard('swim') },
            mech: asMech('rhx guard.reef'),
            home: repo.home,
          });
          const { stdout } = spawnSync(
            'git',
            ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
            { cwd: repo.gitroot },
          );
          const paths = stdout
            .toString('utf8')
            .split('\0')
            .filter(
              (path) =>
                path === '.claude' || /^\.agent\/(?!\.cache\/)/.test(path),
            );

          // `cp`, since node's own copy fails on a link that leads nowhere, as one to a home may
          const copied = spawnSync(
            'cp',
            ['-a', '--parents', '--', ...paths, made.gitroot],
            { cwd: repo.gitroot },
          );
          expect(copied.stderr.toString('utf8')).toEqual('');
          return { tree: made };
        });
        afterAll(() => {
          if (where !== 'here') at.tree.teardown();
        });
        const said = useBeforeAll(async () => {
          const { tree } = at;
          tree.putMech(asMech('rhx guard.reef --strict'));
          const sound = {
            passed: await call(tree, 'pwd'),
            denied: await call(tree, 'swim'),
          };
          tree.putSkill('guard.reef', 'echo "the reef broke" >&2\nexit 1');
          const crashed = await call(tree, 'pwd');
          tree.putSkill('guard.reef', 'sleep 60');
          const overran = await call(tree, 'pwd');
          tree.putSkill('guard.reef', asGuard('swim'));
          return { ...sound, crashed, overran };
        });

        then('it judges, as long as it is sound', () => {
          expect(said.passed.exit).toEqual(0);
          expect(said.denied.exit).toEqual(2);
          expect(said.denied.stderr).toContain('no swim today');
        });
        then('a call is denied as it crashes', () => {
          expect(said.crashed.exit).toEqual(2);
          expect(said.crashed.stderr).toContain('guard gave no verdict');
          expect(said.crashed.stderr).toContain('it crashed, exit 1');
          expect(at.tree.asPlain(said.crashed.stderr)).toMatchSnapshot();
        });
        then('a call is denied as it passes its budget', () => {
          expect(said.overran.exit).toEqual(2);
          expect(said.overran.stderr).toContain('guard gave no verdict');
          expect(said.overran.stderr).toContain('time.wall');
          expect(at.tree.asPlain(said.overran.stderr)).toMatchSnapshot();
        });
      });
  });

  for (const [index, { about, change }] of [
    {
      about: 'its package was uninstalled',
      change: (repo: Awaited<ReturnType<typeof genRepoWithPackage>>): void => {
        repo.setAway();
        rmSync(join(repo.gitroot, 'node_modules', PACKAGE));
        putPackageJson(repo, 'no-package');
      },
    },
    {
      about: 'a new version dropped its role',
      change: (repo: Repo): void => {
        const of = { version: '1.1.0', role: 'diver', mech: null } as const;
        setInstalled({ repo, version: of.version, dir: genPackage(of) });
      },
    },
    {
      about: 'a new version has no mech.yml',
      change: (repo: Repo): void => {
        const of = { version: '1.1.0', role: 'surfer', mech: null } as const;
        setInstalled({ repo, version: of.version, dir: genPackage(of) });
      },
    },
  ].entries())
    given(`[case${index + 2}] a guard over every tool, and ${about}`, () => {
      const repo = useBeforeAll(async () =>
        genRepoWithPackage(`mech-guards-gone-${index}`),
      );
      afterAll(() => repo.teardown());

      when('[t0] all is as installed', () => {
        then('it judges, and so does the one of this repo', async () => {
          expect(repo.exits).toEqual([0, 0]);
          expect((await call(repo, 'pwd')).exit).toEqual(0);
          expect((await call(repo, 'swim')).stderr).toContain('no swim today');
          expect((await call(repo, 'sail')).stderr).toContain('no sail today');
        });
      });

      when('[t1] that is so, and a clone runs a bare init', () => {
        const said = useBeforeAll(async () => {
          change(repo);
          return {
            before: await call(repo, 'swim'),
            asked: await call(repo, 'rhx init'),
            init: await repo.rhx(['init']),
          };
        });

        then('till then no call goes unjudged', () => {
          expect(said.before.exit).toEqual(2);
        });
        then('the init passes, and exits 0', () => {
          expect(said.asked.exit).toEqual(0);
          expect(said.init.exit).toEqual(0);
        });
        then('that guard is gone, and its peer judges on', async () => {
          expect((await call(repo, 'swim')).exit).toEqual(0);
          expect((await call(repo, 'sail')).stderr).toContain('no sail today');
        });
      });
    });

  given('[case5] a guard over every tool, whose package is not there', () => {
    const repo = useBeforeAll(async () =>
      genRepoWithPackage('mech-guards-absent'),
    );
    afterAll(() => repo.teardown());

    for (const [at, { lock, install, other }] of [
      {
        ...{ lock: 'pnpm-lock.yaml', install: 'pnpm install' },
        other: 'npm install',
      },
      {
        ...{ lock: 'package-lock.json', install: 'npm install' },
        other: 'pnpm install',
      },
    ].entries())
      when(`[t${at}] an install was cut short, in a repo with a ${lock}`, () => {
        const said = useBeforeAll(async () => {
          repo.put(lock, ['{}']);
          repo.setAway();
          return {
            denied: await call(repo, 'pwd'),
            stopped: await stop(repo),
            install: await call(repo, install),
            other: await call(repo, other),
            more: await call(repo, `${install} && ls`),
          };
        });

        then('a call is denied, and the denial names that install', () => {
          expect(said.denied.exit).toEqual(2);
          expect(said.denied.stderr).toContain('guard gave no verdict');
          expect(said.denied.stderr).toContain(install);
          expect(repo.asPlain(said.denied.stderr)).toMatchSnapshot();
        });
        then('a stop names it too, as the cure of the fault', () => {
          expect(asWords(said.stopped)).toContain(PACKAGE);
          expect(asWords(said.stopped)).toContain(`\`${install}\``);
          expect(repo.asPlain(asWords(said.stopped))).toMatchSnapshot();
        });
        then('that install passes, and no other', () => {
          expect(said.install.exit).toEqual(0);
          expect(said.other.exit).toEqual(2);
          expect(said.more.exit).toEqual(2);
        });
        then('once it is back, the guard judges again', async () => {
          repo.setBack();
          rmSync(join(repo.gitroot, lock));
          expect((await call(repo, 'pwd')).exit).toEqual(0);
          expect((await call(repo, 'swim')).stderr).toContain('no swim today');
        });
      });
  });

  given('[case6] stop hooks: a keeper that refuses, and one that is slow', () => {
    const asMech = (wall: string): string[] => [
      'skills:',
      '  dock.check: { keeper: { reason: boats tie up at it } }',
      `  note.slow: { budget: { time: { wall: ${wall} } } }`,
      'triggs:',
      '  hook:',
      ...asTriggOfStop('dock.check'),
      ...asTriggOfStop('note.slow'),
    ];
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'mech-guards-stops',
        skills: {
          'dock.check':
            '[ -f .dock ] || exit 0\n[ -s .dock ] && cat .dock >&2\nexit 2',
          'note.slow': '[ -f .slow ] || exit 0\nsleep 3\necho ran >> slow.log',
        },
        mech: asMech('PT1S'),
      });
      const init = await made.rhx(['init']);
      return { ...made, init };
    });
    afterAll(() => repo.teardown());
    const setGone = (path: string): void => rmSync(join(repo.gitroot, path));

    when('[t0] the keeper says why', () => {
      then('the stop is refused, with its reason', async () => {
        expect(repo.init.exit).toEqual(0);
        repo.put('.dock', ['mind the dock']);
        const said = await stop(repo);
        expect(isRefused(said)).toEqual(true);
        expect(asWords(said)).toContain('mind the dock');
        expect(asWords(said)).not.toContain('may have been lost');
      });
    });

    when('[t1] no word of it comes back', () => {
      then('the stop is refused all the same, and says so', async () => {
        writeFileSync(join(repo.gitroot, '.dock'), '');
        const said = await stop(repo);
        setGone('.dock');
        expect(isRefused(said)).toEqual(true);
        expect(asWords(said)).toContain('its reason may have been lost');
        expect(asWords(said)).toContain('dock.check');
        expect(repo.asPlain(asWords(said))).toMatchSnapshot();
      });
    });

    when('[t2] the wall of the slow one is raised, past its first span', () => {
      const said = useBeforeAll(async () => {
        const asSettings = (): string =>
          repo.read('.claude/settings.of.repo.json');
        repo.put('.slow', []);
        const before = { settings: asSettings(), stopped: await stop(repo) };
        const logged = repo.read('slow.log');
        repo.putMech(asMech('PT2M'));
        const init = await repo.rhx(['init']);
        const after = { settings: asSettings(), stopped: await stop(repo) };
        setGone('.slow');
        return { before, logged, init, after };
      });

      then('it was ended by the first one', () => {
        expect(asWords(said.before.stopped)).toContain('time.wall');
        expect(said.logged).toEqual('');
      });
      then('the next stop lets it run to its end', () => {
        expect(said.init.exit).toEqual(0);
        expect(repo.read('slow.log')).toEqual('ran\n');
        expect(asWords(said.after.stopped)).not.toContain('time.wall');
      });
      then('what a clone read as it came up is still right', () => {
        expect(said.after.settings).toEqual(said.before.settings);
        const settings: {
          hooks: Record<string, { hooks: { timeout: number }[] }[]>;
        } = JSON.parse(said.before.settings);
        const [group] = settings.hooks['Stop'] ?? [];
        expect(group?.hooks[0]?.timeout).toBeGreaterThan(120);
      });
    });
  });

  given('[case7] a hook and a cron that call one skill', () => {
    const DIR = '.agent/.cache/repo=.this/role=any/skill=tide.tally';

    /** it acts at every third turn, or once three minutes are over, whichever comes first */
    const TALLY = [
      'ask="$(cat)"',
      'cd "$RHACHET_MECH_DIR" || exit 1',
      'exec 9> lock && flock 9',
      '[ -e since ] || date +%s > since',
      'touch turns',
      'case "$ask" in *\'"kind":"tick"\'*) ;; *) echo turn >> turns ;; esac',
      'age="$(( $(date +%s) - $(cat since) ))"',
      '[ "$(wc -l < turns)" -ge 3 ] || [ "$age" -ge 180 ] || exit 0',
      'rm turns',
      'date +%s > since',
      'echo acted >> acts',
    ].join('\n');
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'mech-guards-debounce',
        skills: { 'tide.tally': TALLY },
        mech: [
          'triggs:',
          '  hook:',
          ...asTriggOfStop('tide.tally'),
          '  cron:',
          ...asTriggOfCron('tide.tally'),
        ],
      });
      const init = await made.rhx(['init']);
      return { ...made, init };
    });
    afterAll(() => repo.teardown());
    const getActs = (): number =>
      repo.read(join(DIR, 'acts')).split('\n').length - 1;
    const getTicks = (): number =>
      repo
        .getAllRecords()
        .filter((one) =>
          JSON.stringify(one.invoked ?? null).includes(`"trigg":"${CRON}"`),
        ).length;

    /** as if it last acted that long ago */
    const setAged = (): void =>
      repo.put(join(DIR, 'since'), [`${Math.floor(Date.now() / 1000) - 200}`]);

    when('[t0] its turns are first', () => {
      then('it acts at the third, and not at the tick after', async () => {
        expect(repo.init.exit).toEqual(0);
        const acts: number[] = [];
        for (const _ of [1, 2, 3]) {
          await stop(repo);
          acts.push(getActs());
        }
        expect(acts).toEqual([0, 0, 1]);
        repo.wakeWeekly({ weeks: 1, wait: 'till-it-ends' });
        expect(getTicks()).toEqual(1);
        expect(getActs()).toEqual(1);
      });
    });

    when('[t1] its time is first', () => {
      then('it acts at the tick, and not at the turn after', async () => {
        await stop(repo);
        await stop(repo);
        expect(getActs()).toEqual(1);
        setAged();
        repo.wakeWeekly({ weeks: 1, wait: 'till-it-ends' });
        expect(getActs()).toEqual(2);
        await stop(repo);
        expect(getActs()).toEqual(2);
      });
    });

    when('[t2] both come at once', () => {
      then('it acts once', async () => {
        await stop(repo);
        const ticks = getTicks();
        setAged();
        repo.wakeWeekly({ weeks: 1, wait: 'naught' });
        await stop(repo);
        await getUntilSoWithin(() => getTicks() > ticks);
        expect(getActs()).toEqual(3);
      });
    });
  });

  given('[case8] a cron whose skill needs node, and node has moved', () => {
    const LACK = 'a PATH with no node on it now';
    const UNITS = join(homedir(), '.config', 'systemd', 'user');
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'mech-guards-node',
        skills: { 'tide.log': "node -p '`the tide is noted`' >> tides.log" },
        mech: ['triggs:', '  cron:', ...asTriggOfCron('tide.log')],
      });
      const init = await made.rhx(['init']);
      return { ...made, init };
    });
    afterAll(() => repo.teardown());

    when('[t0] node is where it was', () => {
      then('a stop has no word of it', async () => {
        expect(repo.init.exit).toEqual(0);
        expect(asWords(await stop(repo))).not.toContain(LACK);
      });
    });

    when('[t1] the PATH that its units have leads to none', () => {
      const said = useBeforeAll(async () => {
        // the box's own node has to stay, so the units are given a PATH that it was never on
        for (const name of repo.getAllUnits()) {
          const path = join(UNITS, name);
          writeFileSync(
            path,
            readFileSync(path, 'utf8')
              .replace(/^Path=.*$/m, 'Path=/nowhere')
              .replace(/^Environment=.*PATH=.*$/m, 'Environment=PATH=/nowhere'),
          );
        }
        return { first: await stop(repo), second: await stop(repo) };
      });

      then('each turn’s stop asks for an init', () => {
        for (const one of [said.first, said.second]) {
          expect(asWords(one)).toContain(LACK);
          expect(asWords(one)).toContain('run rhx init');
        }
        expect(repo.asPlain(asWords(said.first))).toMatchSnapshot();
      });
    });

    when('[t2] one has run', () => {
      then('the stop is silent of it, and the cron has its node', async () => {
        expect((await repo.rhx(['init'])).exit).toEqual(0);
        expect(asWords(await stop(repo))).not.toContain(LACK);
        repo.wakeWeekly({ weeks: 1, wait: 'till-it-ends' });
        expect(repo.read('tides.log')).toEqual('the tide is noted\n');
      });
    });
  });

  given('[case9] a guard over every tool, in a shell with no runtime dir', () => {
    const SKILL = 'skill://repo=.this/role=any/skill=guard.reef';
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'mech-guards-nowhere',
        skills: { 'guard.reef': asGuard('swim') },
        mech: ['triggs:', '  hook:', ...asTriggOfEachTool('rhx guard.reef')],
      });
      const init = await made.rhx(['init']);

      // each `rhx` and each event from here on is of that shell
      made.env['XDG_RUNTIME_DIR'] = '/nowhere';
      return { ...made, init };
    });
    afterAll(() => repo.teardown());

    when('[t0] it is quarantined there', () => {
      const said = useBeforeAll(async () => ({
        before: await call(repo, 'pwd'),
        set: await repo.rhx([
          ...['roles', 'mech', 'quarantine', 'set', '--skill', 'guard.reef'],
          ...['--reason', 'the reef moved', '--mode', 'apply'],
        ]),
        denied: await call(repo, 'pwd'),
      }));
      then('each call is denied, by the marker on disk', () => {
        expect(repo.init.exit).toEqual(0);
        expect(said.before.exit).toEqual(0);
        expect(said.set.exit).toEqual(0);
        expect(repo.asPlain(said.set.stdout)).toMatchSnapshot();
        expect(said.denied.exit).toEqual(2);
        expect(said.denied.stderr).toContain('quarantine get · del · snooze');
        expect(repo.asPlain(said.denied.stderr)).toMatchSnapshot();
      });
    });

    when('[t1] whoever it denies takes the way out that it names', () => {
      const GET = 'roles mech quarantine get';
      const DEL = `roles mech quarantine del --skill ${SKILL} --mode apply`;
      const said = useBeforeAll(async () => ({
        asked: [await call(repo, `rhx ${GET}`), await call(repo, `rhx ${DEL}`)],
        get: await repo.rhx(GET.split(' ')),
        del: await repo.rhx(DEL.split(' ')),
        after: await call(repo, 'pwd'),
        swim: await call(repo, 'swim'),
      }));
      then('each of its commands passes the guard', () => {
        for (const one of said.asked) expect(one.exit).toEqual(0);
      });
      then('get names the command that lifts it', () => {
        expect(said.get.exit).toEqual(0);
        expect(said.get.stdout).toContain(`rhx ${DEL}`);
        expect(repo.asPlain(said.get.stdout)).toMatchSnapshot();
      });
      then('del lifts it, with no human, and the guard judges again', () => {
        expect(said.del.exit).toEqual(0);
        expect(repo.asPlain(said.del.stdout)).toMatchSnapshot();
        expect(said.after.exit).toEqual(0);
        expect(said.swim.exit).toEqual(2);
        expect(said.swim.stderr).toContain('no swim today');
      });
    });
  });
});
