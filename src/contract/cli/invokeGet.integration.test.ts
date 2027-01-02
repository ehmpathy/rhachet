import { now as getNow, type IsoDuration, subDuration } from 'iso-time';
import { given, then, useThen, when } from 'test-fns';
import { getUuid } from 'uuid-fns';

import { genSampleCloneOndisk } from '@src/.test/assets/genSampleCloneOndisk';
import { genSampleHookDispatchRule } from '@src/.test/assets/genSampleHookDispatchRule';
import { genSampleMechRecord } from '@src/.test/assets/genSampleMechRecord';
import {
  genSampleRepoWithMechs,
  type SAMPLE_MECH_FILES,
} from '@src/.test/assets/genSampleRepoWithMechs';
import { execCliVerbWithin } from '@src/.test/infra/execCliVerbWithin';
import { useSampleMechTrees } from '@src/.test/infra/useSampleMechTrees';
import { daoMechLedger } from '@src/access/daos/daoMechLedger';
import { daoMechQuarantineOrder } from '@src/access/daos/daoMechQuarantineOrder';
import { MechQuarantineOrder } from '@src/domain.objects/mech/MechQuarantineOrder';
import { getHookDispatchManifestPathOfBrainDir } from '@src/domain.operations/brains/dispatch/getHookDispatchManifestPathOfBrainDir';
import { setHookDispatchManifest } from '@src/domain.operations/brains/dispatch/setHookDispatchManifest';
import { genMechTreeDir } from '@src/domain.operations/mech/tree/genMechTreeDir';
import { CLONE_ENV_KEYS } from '@src/utils/cloneEnvKeys';

import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { invokeGet } from './invokeGet';
import { invokeRolesSkills } from './invokeRolesSkills';
import { invokeRolesTriggs } from './invokeRolesTriggs';

const GUARD = 'skill://repo=surfschool/role=surfer/skill=tide.guard';
const WAX = 'skill://repo=surfschool/role=surfer/skill=wax.board';

/** a hook that runs no file of its role, so a hash is all its address has of it */
const INLINE = 'shell://repo=surfschool/role=surfer/call=0a1b2c3d';

/** a cron and a sock of a package's role, and a cron whose call leads to no skill: that one never binds */
const SURFER = [
  'skills:',
  "  tide.guard: { keeper: { reason: 'the tide is read all day' } }",
  'triggs:',
  '  cron:',
  '    - { source: rhx get cron://PT1H --output echo, invoke: rhx wax.board --all }',
  '    - { source: rhx get cron://P1D --output echo, invoke: rhx wax.bord }',
  '  sock:',
  '    - source: rhx get sock://github.events --output echo',
  '      filter: { what: review }',
  '      invoke: rhx tide.guard',
];

/** the repo's own role is on the same schedule */
const OWN = [
  'triggs:',
  '  cron:',
  '    - { source: rhx get cron://PT1H --output echo, invoke: rhx say.hello }',
];
const BANS = [
  'triggs:',
  '  hook:',
  '    - source: hook://brain.onTalk',
  "      forbid: { reason: 'the lifecycle events do this' }",
];
const ACTORS = [
  "ambient: '@crew'",
  'actor:',
  '  - slug: crew',
  '    brain: claude',
  '    roles: [.this/any]',
];

describe('rhx get | roles triggs get | roles skills get', () => {
  const { home } = useSampleMechTrees({ slug: 'verb-get' });
  const dirs: string[] = [];
  const genRepo = (
    name: string,
    files: Partial<Record<keyof typeof SAMPLE_MECH_FILES, string[]>> = {},
  ): string => {
    const { gitroot } = genSampleRepoWithMechs({
      slug: `verb-get-${name}`,
      files,
    });
    mkdirSync(join(gitroot, '.git'), { recursive: true });
    const tree = genMechTreeDir({ gitroot });
    if (tree) dirs.push(tree.dir);
    return gitroot;
  };
  afterAll(() => {
    for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
  });

  /** a hook in each of the two forms, and one that is a plain command, as an init leaves them */
  const putHooks = async (gitroot: string): Promise<void> => {
    const author = 'repo=surfschool/role=surfer';
    await setHookDispatchManifest({
      path: getHookDispatchManifestPathOfBrainDir({
        brainDir: join(gitroot, '.claude'),
      }),
      rules: [
        genSampleHookDispatchRule({
          author,
          matcher: 'Write|Edit',
          when: 'before',
          command: 'rhx tide.guard',
          form: 'triggs',
        }),
        genSampleHookDispatchRule({
          author,
          event: 'Stop',
          command: 'rhx tide.guard --when stop',
        }),
        genSampleHookDispatchRule({ author, command: 'rhx wax.bord' }),
        genSampleHookDispatchRule({
          author,
          event: 'Stop',
          command: 'echo tide',
          shell: 'shell://repo=surfschool/role=surfer/file=inits/tide.sh',
        }),
        genSampleHookDispatchRule({
          author,
          event: 'Stop',
          command: 'rhx roles cost --all',
          shell: INLINE,
        }),
      ],
    });
  };

  const put = (
    ago: IsoDuration,
    input: Omit<Parameters<typeof genSampleMechRecord>[0], 'at'>,
  ): void => {
    const at = subDuration(getNow(), ago);
    daoMechLedger.append({
      record: {
        ...genSampleMechRecord({ at: '14:00', ...input }),
        occurredAt: at,
        observedAt: at,
      },
      now: at,
    });
  };

  const exec = async (cwd: string, args: string[]) => {
    const { stdout, stderr, status } = await execCliVerbWithin({
      args,
      cwd,
      env: { [CLONE_ENV_KEYS.serial]: '' },
      register: (program) => {
        invokeGet({ program });
        const command = program.command('roles');
        invokeRolesTriggs({ command });
        invokeRolesSkills({ command });
      },
    });
    const asPlain = (text: string): string =>
      text
        .split(cwd)
        .join('<tree>')
        .split(home)
        .join('<home>')
        .replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, '<time>')
        .replace(/([,·]) [\dhms. ]+ ago/g, '$1 <age> ago');
    return { stdout: asPlain(stdout), stderr: asPlain(stderr), status };
  };

  given('[case1] a repo with two roles, and a trigg of each kind', () => {
    const cwd = genRepo('all', { package: SURFER, own: OWN, repo: BANS });
    beforeAll(async () => {
      await putHooks(cwd);
      put('PT2H', {
        tree: cwd,
        slug: 'a',
        invoked: {
          skill: WAX,
          trigg: 'cron://PT1H',
          invoke: 'rhx wax.board --all',
          trigg8: '5c1f09aa',
        },
      });
      put('PT1H', {
        tree: cwd,
        slug: 'b',
        invoked: { skill: WAX, trigg: 'call' },
        outcome: { watch: 'watched', how: 'ended', exit: 2, loss: null },
      });
      for (const [skill, trigg] of [
        [WAX, 'cron://PT1H'],
        [INLINE, 'hook://brain.onStop'],
      ] as const) {
        const order = new MechQuarantineOrder({
          ...{ skill, trigg, clone: null, tree: cwd },
          set: { occurredAt: getNow(), by: { actor: null, clone: null } },
          grounds: { reason: 'it thrashes the disk' },
          liftedBefore: null,
        });
        daoMechQuarantineOrder.set({
          place: { kind: 'tree', tree: cwd },
          ...{ reach: order, order },
        });
      }
    });

    when('[t0] its triggs are asked for', () => {
      const all = useThen('all are asked for', async () =>
        exec(cwd, ['roles', 'triggs', 'get']),
      );
      const one = useThen('a hook is asked for by its address', async () =>
        exec(cwd, ['get', 'hook://brain.onStop']),
      );
      const socks = useThen('the socks are asked for by field', async () =>
        exec(cwd, ['roles', 'triggs', 'socks', 'get', '--output', 'json']),
      );
      then(
        'each is there by its address, with what it runs and whose it is',
        async () => {
          const said = all;
          expect(said.stderr).toEqual('');
          expect(said.status).toEqual(0);
          expect(said.stdout).toContain('hook://brain.onTool');
          expect(said.stdout).toContain('sock://github.events');
          expect(said.stdout).toContain("did you mean 'wax.board'?");
          expect(said.stdout).toContain('forbidden in this repo');
          expect(said.stdout).not.toContain('cron://P1D');
          expect(said.stdout).toMatchSnapshot();
        },
      );
      then('a hook that a hash names has its command beside it', async () => {
        for (const { stdout } of [all, one]) {
          expect(stdout).toContain(INLINE);
          expect(stdout).toContain('its call = rhx roles cost --all');
        }

        // its quarantine is told below it, and doesn't say the command over again
        expect(one.stdout).toContain('it thrashes the disk');
        expect(one.stdout.split('its call = ')).toHaveLength(2);
        expect(one.stdout).toMatchSnapshot();
      });
      then('one kind, or one role, narrows it', async () => {
        const crons = await exec(cwd, ['roles', 'triggs', 'crons', 'get']);
        expect(crons.stdout).toContain('cron://PT1H');
        expect(crons.stdout).not.toContain('hook');
        expect(crons.stdout).toMatchSnapshot();
        const own = await exec(cwd, [
          'roles',
          'triggs',
          'get',
          '--role',
          '.this/any',
        ]);
        expect(own.stdout).toContain('say.hello');
        expect(own.stdout).not.toContain('wax.board');
        expect(own.stdout).toMatchSnapshot();
      });
      then(
        'the hooks alone, and the socks alone, are told as they are',
        async () => {
          const hooks = await exec(cwd, ['roles', 'triggs', 'hooks', 'get']);
          expect(hooks.status).toEqual(0);
          expect(hooks.stdout).toContain('hook://brain.onTool');
          expect(hooks.stdout).not.toContain('cron://');
          expect(hooks.stdout).toMatchSnapshot('hooks');
          const sock = await exec(cwd, ['roles', 'triggs', 'socks', 'get']);
          expect(sock.status).toEqual(0);
          expect(sock.stdout).toContain('sock://github.events');
          expect(sock.stdout).toMatchSnapshot('socks');
        },
      );
      then('each kind gives the same by field, with its bans', async () => {
        for (const args of [
          ['roles', 'triggs', 'get', '--output', 'json'],
          ['roles', 'triggs', 'hooks', 'get', '--output', 'json'],
          ['roles', 'triggs', 'crons', 'get', '--output', 'json'],
        ]) {
          const said = await exec(cwd, args);
          expect(said.status).toEqual(0);
          expect(() => JSON.parse(said.stdout)).not.toThrow();
          expect(said.stdout).toMatchSnapshot(args.slice(2).join(' '));
        }
      });
      then('a machine reads the same by field', async () => {
        expect(socks.stdout).toMatchSnapshot();
        expect(JSON.parse(socks.stdout)).toMatchObject({
          triggs: [
            {
              trigg: 'sock://github.events',
              role: { repo: 'surfschool', role: 'surfer' },
              skill: GUARD,
              filter: { what: 'review' },
              carrier: 'tree',
            },
          ],
        });
      });
    });

    when('[t1] one address is asked for', () => {
      then(
        'a trigg: each skill on it, how it went last, and what stops it',
        async () => {
          const said = await exec(cwd, ['get', 'cron://PT1H']);
          expect(said.stderr).toEqual('');
          expect(said.stdout).toContain('it thrashes the disk');
          expect(said.stdout).toContain('none on record in the last 7 days');
          expect(said.stdout).toMatchSnapshot();
        },
      );
      then('a skill by its bare name: each trigg, and by hand', async () => {
        const said = await exec(cwd, ['get', 'wax.board']);
        expect(said.stderr).toEqual('');
        expect(said.stdout).toContain(`get ${WAX}`);
        expect(said.stdout).toMatchSnapshot();
      });
      then('a keeper: why it lives on', async () => {
        const said = await exec(cwd, ['get', GUARD]);
        expect(said.stdout).toContain('keeper = the tide is read all day');
        expect(said.stdout).toMatchSnapshot();
      });
      then('a trigg that the repo forbids: why', async () => {
        const said = await exec(cwd, ['get', 'hook://brain.onTalk']);
        expect(said.stdout).toContain(
          'forbidden in this repo, since the lifecycle events do this',
        );
        expect(said.status).toEqual(0);
        expect(said.stdout).toMatchSnapshot();
      });
      then('one that is none is refused, with the way out', async () => {
        const said = await exec(cwd, ['get', 'cron://hourly']);
        expect(said.status).toEqual(2);
        expect(said.stderr).toContain('rhx roles triggs get');
        expect(said.stderr).toMatchSnapshot();
      });
      then('a skill has no event to echo, so that is refused', async () => {
        const said = await exec(cwd, ['get', WAX, '--output', 'echo']);
        expect(said).toMatchObject({ status: 2, stdout: '' });
        expect(said.stderr).toContain('--output echo is for a cron://');
        expect(said.stderr).toMatchSnapshot();
      });
    });

    when('[t2] its skills are asked for', () => {
      then('each is there by its role, and a keeper says so', async () => {
        const said = await exec(cwd, ['roles', 'skills', 'get']);
        expect(said.stderr).toEqual('');
        expect(said.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case2] a repo whose own actor lacks one of its roles', () => {
    const cwd = genRepo('none', { package: SURFER, own: OWN, actors: ACTORS });
    when('[t0] its triggs are asked for', () => {
      then(
        'those of that role say that naught sets them off, and that no hook is installed',
        async () => {
          const said = await exec(cwd, ['roles', 'triggs', 'get']);
          expect(said.stdout).toContain(
            'not run, since neither this tree nor a clone alive here has its role',
          );
          expect(said.stdout).toContain('no hook is installed here');
          expect(said.stdout).toMatchSnapshot();
        },
      );
    });
    when('[t1] a clone that has that role is alive', () => {
      then('they run for as long as it is, and none says not', async () => {
        await genSampleCloneOndisk({
          repoPath: cwd,
          roles: ['surfschool/surfer'],
          socketEligible: false,
          serial: getUuid(),
          slug: null,
        });
        const said = await exec(cwd, ['get', 'cron://PT1H']);
        expect(said.stdout).toContain(
          'runs for as long as a clone with its role is alive here',
        );
        expect(said.stdout).not.toContain('not run, since');
        expect(said.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case3] a repo whose actors.yml cannot be read', () => {
    const cwd = genRepo('unread', { own: OWN, actors: ['ambient: [ {'] });
    when('[t0] its triggs are asked for', () => {
      then('each is there still, and says why it does not run', async () => {
        const said = await exec(cwd, ['roles', 'triggs', 'get']);
        expect(said.status).toEqual(0);
        expect(said.stdout).toContain(
          'not run, since .agent/actors.yml cannot be read',
        );
        expect(said.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case4] a repo with no trigg at all', () => {
    const cwd = genRepo('bare');
    when('[t0] its triggs are asked for, all of them and by kind', () => {
      then('each list says that there is none', async () => {
        const lists: string[] = [];
        for (const kind of [[], ['hooks'], ['crons'], ['socks']]) {
          const args = ['roles', 'triggs', ...kind, 'get'];
          const said = await exec(cwd, args);
          expect(said).toMatchObject({ status: 0, stderr: '' });
          expect(said.stdout).toContain('runs a skill here');
          lists.push(said.stdout);
        }
        expect(lists.join('\n\n')).toMatchSnapshot();
      });
    });
  });
});
