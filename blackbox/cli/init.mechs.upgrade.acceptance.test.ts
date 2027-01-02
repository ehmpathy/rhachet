import { MalfunctionError } from 'helpful-errors';
import { given, then, useBeforeAll, when } from 'test-fns';

import { asShellLinesOfDetached } from '@/blackbox/.test/assets/asShellLinesOfDetached';
import {
  genTestRepoOfMechs,
  type CliSaid,
} from '@/blackbox/.test/infra/genTestRepoOfMechs';
import {
  genTestRolePackage,
  type TestRoleOfPackage,
} from '@/blackbox/.test/infra/genTestRolePackage';
import { getUntilSoWithin } from '@/blackbox/.test/infra/getUntilSoWithin';
import { invokeRhachetCliBinary } from '@/blackbox/.test/infra/invokeRhachetCliBinary';

import {
  existsSync,
  mkdirSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

jest.setTimeout(420_000);

const PACKAGE = 'rhachet-roles-surfschool';
const CRON = 'cron://P1W';
const SOCK = 'sock://tide.events';
const BUDGET = '.agent/budget.mech.yml';

/** what a repo's package.json calls at each install, as the last release wrote it */
const PREPARE = 'rhachet init --keys --hooks --roles surfer';
const PACKAGE_JSON = JSON.stringify(
  {
    name: 'surfshop',
    organization: 'surfclub',
    scripts: { 'prepare:rhachet': PREPARE },
    devDependencies: {
      'rhachet-brains-anthropic': '*',
      [PACKAGE]: '1.0.0',
    },
  },
  null,
  2,
);

/** a role as the last release had it: a guard under the older words, and skills that say naught of budgets */
const SURFER: TestRoleOfPackage = {
  slug: 'surfer',
  files: {
    'boot.yml': 'briefs:\n  say:\n    - briefs/tides.md\n',
    'briefs/tides.md': 'read the tide first\n',
    'skills/guard.tide.sh':
      '#!/usr/bin/env bash\ngrep -q swim && { echo "the tide is out" >&2; exit 2; }\nexit 0\n',
    'skills/wax.board.sh': '#!/usr/bin/env bash\necho waxed\n',
    'skills/dock.up.sh': [
      '#!/usr/bin/env bash',
      'echo "the dock is up"',
      ...asShellLinesOfDetached({ name: 'dock-lights', seconds: 300 }),
      'echo $! > "$DOCK_PID"\n',
    ].join('\n'),
    'skills/alarm.set.sh':
      '#!/usr/bin/env bash\nsystemd-run --user --on-calendar=daily echo wake\n',
    'skills/tide.log.sh': '#!/usr/bin/env bash\ncat >> tides.log\n',
  },
  build: {
    hooks: {
      onBrain: {
        onTool: [
          {
            command: './node_modules/.bin/rhx guard.tide',
            timeout: 'PT30S',
            filter: { what: 'Bash', when: 'before' },
          },
        ],
      },
    },
  },
};

/** its next version, whose build declares a cron and a sock too */
const SURFER_NEXT: TestRoleOfPackage = {
  ...SURFER,
  files: {
    ...SURFER.files,
    'boot.yml': `budget:\n  tokens: 5000\n${SURFER.files['boot.yml']}`,
  },
  build: {
    ...SURFER.build,
    mech: {
      budget: { per: { default: { time: { wall: 'PT1M' } } } },
      skills: { 'dock.up': { keeper: { reason: 'boats tie up at it' } } },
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

type Repo = ReturnType<typeof genTestRepoOfMechs>;

/** what the last release's build wrote of it. this one's refuses a role that has no budgets */
const MANIFEST_OF_LAST_RELEASE = [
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
  '',
].join('\n');

/** build a version of the package, as its author would, and have it installed here */
const setPackageInstalled = (input: {
  repo: Repo;
  role: TestRoleOfPackage;
  builtBy: 'last-release' | 'this-release';
}): void => {
  const built = genTestRolePackage({
    slug: 'mechs-upgrade-package',
    roles: [input.role],
  });
  if (input.builtBy === 'last-release')
    writeFileSync(
      join(built.path, 'rhachet.repo.yml'),
      MANIFEST_OF_LAST_RELEASE,
    );
  if (input.builtBy === 'this-release') {
    const said = invokeRhachetCliBinary({
      args: ['repo', 'introspect'],
      cwd: built.path,
    });
    if (said.status !== 0)
      throw new MalfunctionError('its build went badly', {
        stderr: said.stderr,
      });
  }
  const place = join(input.repo.gitroot, 'node_modules', PACKAGE);
  mkdirSync(join(place, '..'), { recursive: true });
  // the last one stays beside it, so the teardown finds its readonly dirs too
  if (existsSync(place)) renameSync(place, `${place}.before-${input.builtBy}`);
  symlinkSync(built.path, place);
};

const isAlive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

/**
 * .what = a repo as the last release left it, with no word of budgets, on the day it upgrades
 * .why = each repo that has rhachet today goes through that day. none may lose a hook, a daemon, or an install to it
 */
describe('init.mechs.upgrade.acceptance', () => {
  given('[case1] a repo with a package, a guard of the older words, and no budget', () => {
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'mechs-upgrade',
        skills: {},
        mech: ['triggs: {}'],
      });
      rmSync(join(made.gitroot, '.agent', 'repo=.this'), { recursive: true });
      made.put('package.json', [PACKAGE_JSON]);
      made.env['DOCK_PID'] = join(made.gitroot, 'dock.pid');
      setPackageInstalled({
        repo: made,
        role: SURFER,
        builtBy: 'last-release',
      });
      return made;
    });
    const getDockPid = (): number => Number(repo.read('dock.pid').trim());
    const call = (command: string): Promise<CliSaid> =>
      repo.fire('PreToolUse', {
        tool_name: 'Bash',
        tool_input: { command },
      });
    afterAll(() => {
      const pid = getDockPid();
      if (pid > 0 && isAlive(pid)) process.kill(pid, 'SIGKILL');
      repo.teardown();
    });

    when('[t0] the first install after the upgrade runs its prepare', () => {
      const said = useBeforeAll(async () =>
        repo.rhx(PREPARE.split(' ').slice(1)),
      );

      then('it exits 0, and says that --hooks is not needed', () => {
        expect(said).toMatchObject({ exit: 0, stderr: '' });
        expect(said.stdout).toContain('no longer needed');
        expect(repo.asPlain(said.stdout)).toMatchSnapshot();
      });
      then('package.json is as it was', () => {
        expect(repo.read('package.json')).toEqual(`${PACKAGE_JSON}\n`);
      });
      then('its guard judges as before', async () => {
        const denied = await call('swim');
        expect(denied.exit).toEqual(2);
        expect(denied.stderr).toContain('the tide is out');
        expect((await call('pwd')).exit).toEqual(0);
      });
    });

    when('[t1] its people go on with their work', () => {
      const said = useBeforeAll(async () => ({
        wax: await repo.rhx(['wax.board']),
        dock: await repo.rhx(['dock.up']),
        alarm: await repo.rhx(['alarm.set']),
        stop: await repo.fire('Stop'),
      }));

      then('each skill runs, measured, with no word of ours', () => {
        expect(said.wax.exit).toEqual(0);
        expect(said.wax.stdout).toContain('waxed');
        expect(said.wax.stderr).toEqual('');
        const all = repo
          .getAllRecords()
          .filter((one) => one.kind === 'invocation');
        expect(all.length).toBeGreaterThan(0);
        for (const one of all) expect(one.strike).toEqual(null);
      });
      then('the daemon that one leaves goes on', () => {
        expect(said.dock.exit).toEqual(0);
        expect(isAlive(getDockPid())).toEqual(true);
      });
      then('one that calls an os scheduler is refused, with a cron named', () => {
        expect(said.alarm.exit).not.toEqual(0);
        expect(said.alarm.stderr).toContain('cron');
        expect(repo.asPlain(said.alarm.stderr)).toMatchSnapshot();
      });
      then('a stop has no word of a budget', () => {
        expect(said.stop.exit).toEqual(0);
        expect(`${said.stop.stdout}${said.stop.stderr}`).not.toContain(
          'budget',
        );
      });
      then('cost marks the one that leaves a daemon', async () => {
        const cost = await repo.rhx(['roles', 'mech', 'cost']);
        expect(cost.exit).toEqual(0);
        expect(cost.stdout).toContain('dock.up');
        expect(cost.stdout).toContain('keeper');
      });
    });

    when('[t2] the repo writes a budget of its own', () => {
      const said = useBeforeAll(async () => {
        process.kill(getDockPid(), 'SIGKILL');
        repo.put(BUDGET, [
          'budget:',
          '  per: { default: { time: { wall: PT1M } } }',
        ]);
        const first = await repo.rhx(['dock.up']);
        const pid = getDockPid();
        return { first, pid, init: await repo.rhx(['init']) };
      });

      then('the next call is under it, with no init', async () => {
        await getUntilSoWithin(() => !isAlive(said.pid));
        expect(said.first.stderr).toContain('strike');
        expect(said.first.stderr).toContain('keeper');
        expect(repo.asPlain(said.first.stderr)).toMatchSnapshot();
      });
      then('an init says that it reaches each package too', () => {
        expect(said.init.exit).toEqual(0);
        expect(said.init.stdout).toContain(BUDGET);
        expect(said.init.stdout).toContain('rhx roles mech cost');
        expect(repo.asPlain(said.init.stdout)).toMatchSnapshot();
      });
    });

    when('[t3] a person has it be a keeper here, by a mod', () => {
      then('its daemon goes on, and it is on the list', async () => {
        mkdirSync(join(repo.gitroot, '.agent/repo=.mods/role=surfer'), {
          recursive: true,
        });
        repo.put('.agent/repo=.mods/role=surfer/boot.yml', [
          'of: surfschool/surfer@1.0.0',
        ]);
        repo.put('.agent/repo=.mods/role=surfer/mech.yml', [
          'skills:',
          '  dock.up: { keeper: { reason: boats tie up at it } }',
        ]);
        expect((await repo.rhx(['init'])).exit).toEqual(0);
        const said = await repo.rhx(['dock.up']);
        expect(said.exit).toEqual(0);
        expect(said.stderr).not.toContain('strike');
        expect(isAlive(getDockPid())).toEqual(true);
        const listed = await repo.rhx(['roles', 'skills', 'keepers', 'get']);
        expect(listed.stdout).toContain('dock.up');
        expect(listed.stdout).toContain('boats tie up at it');
      });
    });

    when('[t4] a new version of the role has a cron and a sock', () => {
      then('that same prepare installs them', async () => {
        expect(repo.getAllUnits()).toEqual([]);
        setPackageInstalled({
          repo,
          role: SURFER_NEXT,
          builtBy: 'this-release',
        });
        const said = await repo.rhx(PREPARE.split(' ').slice(1));
        expect(said.exit).toEqual(0);
        expect(said.stdout).toContain(CRON);
        expect(said.stdout).toContain(SOCK);
        expect(repo.asPlain(said.stdout)).toMatchSnapshot();
        const kinds = repo
          .getAllUnits()
          .flatMap((name) => [name.split('.').at(-1)]);
        expect(kinds.sort()).toEqual([
          ...['service', 'service', 'socket', 'timer'],
        ]);
        expect((await call('swim')).exit).toEqual(2);
      });
    });
  });
});
