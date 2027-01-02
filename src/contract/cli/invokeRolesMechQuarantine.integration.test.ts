import { now as getNow } from 'iso-time';
import { given, then, when } from 'test-fns';

import { genSampleHookDispatchRule } from '@src/.test/assets/genSampleHookDispatchRule';
import { genSampleMechStrike } from '@src/.test/assets/genSampleMechStrike';
import { genSampleRepoWithMechs } from '@src/.test/assets/genSampleRepoWithMechs';
import { execCliVerbWithin } from '@src/.test/infra/execCliVerbWithin';
import { genTempDirPhysical } from '@src/.test/infra/genTempDirPhysical';
import { useSampleMechTrees } from '@src/.test/infra/useSampleMechTrees';
import { daoMechQuarantineOrder } from '@src/access/daos/daoMechQuarantineOrder';
import { MechQuarantineOrder } from '@src/domain.objects/mech/MechQuarantineOrder';
import { getHookDispatchManifestPathOfBrainDir } from '@src/domain.operations/brains/dispatch/getHookDispatchManifestPathOfBrainDir';
import { setHookDispatchManifest } from '@src/domain.operations/brains/dispatch/setHookDispatchManifest';
import { genMechTreeDir } from '@src/domain.operations/mech/tree/genMechTreeDir';
import { CLONE_ENV_KEYS } from '@src/utils/cloneEnvKeys';

import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { invokeRolesMechQuarantine } from './invokeRolesMechQuarantine';

const HELLO = 'skill://repo=.this/role=any/skill=say.hello';
const WAX = 'skill://repo=surfschool/role=surfer/skill=wax.board';
const CLONE = '0c1d2e3f-0000-4000-8000-000000000001';

describe('rhx roles mech quarantine', () => {
  const { home } = useSampleMechTrees({ slug: 'verb-quarantine' });
  const dirs: string[] = [];
  const genRepo = (name: string): string => {
    const { gitroot } = genSampleRepoWithMechs({
      slug: `verb-quarantine-${name}`,
      files: {},
    });
    mkdirSync(join(gitroot, '.git'), { recursive: true });
    const tree = genMechTreeDir({ gitroot });
    if (tree) dirs.push(tree.dir);
    return gitroot;
  };
  afterAll(() => {
    for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
  });

  /** one verb, and what it said with each path and each time out of it */
  const exec = async (
    cwd: string,
    args: string[],
    clone: string | undefined = undefined,
    env: Record<string, string> = {},
  ) => {
    const { stdout, stderr, status } = await execCliVerbWithin({
      args: ['mech', 'quarantine', ...args],
      cwd,
      env: { [CLONE_ENV_KEYS.serial]: clone ?? '', ...env },
      register: (program) =>
        invokeRolesMechQuarantine({ mechCommand: program.command('mech') }),
    });
    const asPlain = (text: string): string =>
      text
        .split(cwd)
        .join('<tree>')
        .split(home)
        .join('<home>')
        .replace(/"tree8": "[0-9a-f]{8}"/g, '"tree8": "<tree8>"')
        .replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, '<time>')
        .replace(/· [\dhms. ]+ ago/g, '· <age> ago');
    return { stdout: asPlain(stdout), stderr: asPlain(stderr), status };
  };

  given('[case1] a skill that strikes quarantined on call', () => {
    const cwd = genRepo('strikes');
    beforeAll(() => {
      const order = new MechQuarantineOrder({
        skill: WAX,
        trigg: 'call',
        clone: null,
        tree: cwd,
        set: { occurredAt: getNow(), by: { actor: null, clone: CLONE } },
        grounds: {
          strikes: [
            genSampleMechStrike({ at: '14:00' }),
            genSampleMechStrike({ at: '14:01' }),
            genSampleMechStrike({ at: '14:02', used: 'PT3S' }),
          ],
        },
        liftedBefore: null,
      });
      const of = { place: { kind: 'tree' as const, tree: cwd }, reach: order };
      daoMechQuarantineOrder.set({ ...of, order });
      daoMechQuarantineOrder.refused.append(of);
      daoMechQuarantineOrder.refused.append(of);
    });
    when('[t0] it is asked which there are', () => {
      then('it says why, since when, and how to lift it', async () => {
        const said = await exec(cwd, ['get']);
        expect(said.status).toEqual(0);
        expect(said.stdout).toContain('1 quarantined');
        expect(said.stdout).toContain('refused = 2 calls since');
        expect(said.stdout).toContain(
          `rhx roles mech quarantine del --skill ${WAX} --trigg call --mode apply`,
        );
        expect(said.stdout).toMatchSnapshot();
      });
      then('a machine reads the same by field', async () => {
        const { stdout } = await exec(cwd, ['get', '--output', 'json']);
        expect(stdout).toMatchSnapshot();
        expect(JSON.parse(stdout)).toMatchObject({
          scope: { kind: 'tree', tree: expect.any(String) },
          quarantined: [
            {
              reach: { skill: WAX, trigg: 'call', clone: null },
              place: 'tree',
              refused: { count: 2, past: null },
              snooze: null,
            },
          ],
        });
      });
    });
    when('[t1] a clone snoozes it', () => {
      then('it stays quarantined, and get says who is on it', async () => {
        const snoozed = await exec(
          cwd,
          ['snooze', '--skill', 'wax.board', '--reason', 'a cache is due'],
          CLONE,
        );
        expect(snoozed.status).toEqual(0);
        expect(snoozed.stdout).toMatchSnapshot();
        const { stdout } = await exec(cwd, ['get']);
        expect(stdout).toContain('1 quarantined');
        expect(stdout).toContain('snoozed till <time>, by @:0c1d2e3f');
      });
      then('one that is too long, or with no reason, is refused', async () => {
        const long = await exec(cwd, [
          'snooze',
          '--for',
          'PT2H',
          '--reason',
          'x',
        ]);
        expect(long.status).toEqual(2);
        expect(long.stderr).toMatchSnapshot();
        const mute = await exec(cwd, ['snooze']);
        expect(mute.status).toEqual(2);
        expect(mute.stderr).toContain('a snooze needs a reason');
        expect(mute.stderr).toMatchSnapshot();
        const odd = await exec(cwd, ['snooze', '--for', 'an hour']);
        expect(odd.status).toEqual(2);
        expect(odd.stderr).toContain('--for PT15M');
        expect(odd.stderr).toMatchSnapshot();
      });
      then('a machine reads the snooze by field', async () => {
        const said = await exec(
          cwd,
          [
            ...['snooze', '--skill', 'wax.board', '--reason', 'a cache is due'],
            ...['--output', 'json'],
          ],
          CLONE,
        );
        expect(said.status).toEqual(0);
        expect(said.stdout).toMatchSnapshot();
      });
    });
    when('[t2] a clone plans its lift, then does it', () => {
      then('the plan changes naught', async () => {
        const plan = await exec(cwd, ['del', '--skill', 'wax.board'], CLONE);
        expect(plan.status).toEqual(0);
        expect(plan.stdout).toMatchSnapshot();
        expect((await exec(cwd, ['get'])).stdout).toContain('1 quarantined');
      });
      then('a machine reads the plan by field', async () => {
        const plan = await exec(
          cwd,
          ['del', '--skill', 'wax.board', '--output', 'json'],
          CLONE,
        );
        expect(plan.status).toEqual(0);
        expect(plan.stdout).toMatchSnapshot();
      });
      then('the act lifts it, and says who did', async () => {
        const done = await exec(
          cwd,
          ['del', '--skill', 'wax.board', '--mode', 'apply'],
          CLONE,
        );
        expect(done.status).toEqual(0);
        expect(done.stdout).toMatchSnapshot();
        const { stdout } = await exec(cwd, ['get']);
        expect(stdout).toContain('0 quarantined');
        expect(stdout).toMatchSnapshot();
      });
      then('a second lift says there is none', async () => {
        const again = await exec(cwd, [
          'del',
          '--skill',
          'wax.board',
          '--mode',
          'apply',
        ]);
        expect(again.status).toEqual(2);
        expect(again.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case2] a person who saw a skill thrash', () => {
    const cwd = genRepo('hand');
    const asked = [
      'set',
      '--skill',
      'say.hello',
      '--trigg',
      'cron://PT1H',
      '--reason',
      'it thrashes the disk',
    ];
    when('[t0] they set one by hand', () => {
      then('the plan changes naught, and the act does it', async () => {
        const plan = await exec(cwd, asked);
        expect(plan.status).toEqual(0);
        expect(plan.stdout).toMatchSnapshot();
        expect((await exec(cwd, ['get'])).stdout).toContain('0 quarantined');
        const done = await exec(cwd, [...asked, '--mode', 'apply']);
        expect(done.status).toEqual(0);
        expect(done.stdout).toMatchSnapshot();
      });
      then('a machine reads the plan and the act by field too', async () => {
        const plan = await exec(cwd, [...asked, '--output', 'json']);
        expect(plan.status).toEqual(0);
        expect(plan.stdout).toMatchSnapshot();
        const done = await exec(cwd, [
          ...asked,
          ...['--mode', 'apply', '--output', 'json'],
        ]);
        expect(done.status).toEqual(0);
        expect(done.stdout).toMatchSnapshot();
      });
    });
    when('[t1] what they ask makes no sense', () => {
      const cases: { about: string; args: string[]; says: string }[] = [
        {
          about: 'no skill and no trigg',
          args: ['set', '--reason', 'x'],
          says: 'a quarantine is of a skill, a trigg, or both',
        },
        {
          about: 'no reason, in a plan too',
          args: ['set', '--skill', 'say.hello'],
          says: 'a quarantine by hand needs a reason',
        },
        {
          about: 'a cron for one clone',
          args: [...asked, '--clone', `@:${CLONE}`],
          says: 'a cron serves no one clone',
        },
        {
          about: 'a skill by a name with a typo',
          args: ['set', '--skill', 'say.helo', '--reason', 'x'],
          says: 'did you mean say.hello?',
        },
        {
          about: 'a whole address with a typo',
          args: ['set', '--skill', `${HELLO}o`, '--reason', 'x'],
          says: 'no role here has that skill',
        },
        {
          about: 'a scope there is none of',
          args: ['get', '--scope', 'global'],
          says: '--scope grove',
        },
        {
          about: 'a mode there is none of',
          args: [...asked, '--mode', 'go'],
          says: '--mode apply',
        },
        {
          about: 'a clone that is not here',
          args: ['get', '--clone', '@:nobody'],
          says: "no clone here is '@:nobody'",
        },
      ];
      for (const { about, args, says } of cases)
        then(`exit 2 for ${about}, with the way out`, async () => {
          const { status, stderr } = await exec(cwd, args);
          expect(stderr).toContain(says);
          expect(stderr).toMatchSnapshot();
          expect(status).toEqual(2);
        });
    });
  });

  given('[case3] a hook that its address names by a hash alone', () => {
    const cwd = genRepo('inline');
    const skill = 'shell://repo=.this/role=any/call=0a1b2c3d';
    const path = getHookDispatchManifestPathOfBrainDir({
      brainDir: join(cwd, '.claude'),
    });
    beforeAll(async () => {
      await setHookDispatchManifest({
        path,
        rules: [
          genSampleHookDispatchRule({
            event: 'Stop',
            command: 'rhx roles cost --all',
            shell: skill,
          }),
        ],
      });
      const order = new MechQuarantineOrder({
        ...{ skill, trigg: 'hook://brain.onStop', clone: null, tree: cwd },
        set: { occurredAt: getNow(), by: { actor: null, clone: null } },
        grounds: { reason: 'it thrashes the disk' },
        liftedBefore: null,
      });
      daoMechQuarantineOrder.set({
        place: { kind: 'tree', tree: cwd },
        ...{ reach: order, order },
      });
    });
    when('[t0] it is asked which there are', () => {
      then('the command is beside the hash', async () => {
        const { stdout } = await exec(cwd, ['get']);
        expect(stdout).toContain('its call = rhx roles cost --all');
        expect(stdout).toMatchSnapshot();
      });
    });
    when('[t1] no init has it installed any more', () => {
      then('it is told of by its address alone', async () => {
        rmSync(path);
        const { stdout, status } = await exec(cwd, ['get']);
        expect(status).toEqual(0);
        expect(stdout).toContain(skill);
        expect(stdout).not.toContain('its call');
      });
    });
  });

  given('[case4] a skill quarantined across the grove', () => {
    const cwd = genRepo('grove');
    const peer = genRepo('grove-peer');
    const outside = genTempDirPhysical({ slug: 'verb-outside' });
    beforeAll(async () => {
      await exec(peer, [
        ...['set', '--skill', 'say.hello', '--scope', 'grove'],
        ...['--reason', 'it fills the disk', '--mode', 'apply'],
      ]);
    });
    // the grove is shared by each case here, so this one leaves it clean
    afterAll(async () => {
      await exec(peer, [
        ...['del', '--skill', 'say.hello', '--scope', 'grove'],
        ...['--mode', 'apply'],
      ]);
    });
    when('[t0] one worktree lifts its own part', () => {
      then('exit 2, and the wider one is named with its command', async () => {
        const { status, stderr } = await exec(cwd, [
          ...['del', '--skill', 'say.hello', '--trigg', 'call'],
          ...['--mode', 'apply'],
        ]);
        expect(status).toEqual(2);
        expect(stderr).toContain(
          `rhx roles mech quarantine del --skill ${HELLO} --scope grove --mode apply`,
        );
        expect(stderr).toMatchSnapshot();
      });
      then('it is listed there, since it refuses there', async () => {
        const { stdout } = await exec(cwd, ['get']);
        expect(stdout).toContain('across the grove');
      });
    });
    when('[t1] both are there, and its own is lifted', () => {
      then('exit 0, and it says that the wider one still refuses', async () => {
        await exec(cwd, [
          ...['set', '--skill', 'say.hello', '--trigg', 'call'],
          ...['--reason', 'here too', '--mode', 'apply'],
        ]);
        const { status, stdout } = await exec(cwd, [
          ...['del', '--skill', 'say.hello', '--trigg', 'call'],
          ...['--mode', 'apply'],
        ]);
        expect(status).toEqual(0);
        expect(stdout).toContain('still refused, by a wider one');
        expect(stdout).toMatchSnapshot();
      });
    });
    when('[t2] it is asked outside every repo', () => {
      then('with no scope: exit 2, and the flag is named', async () => {
        const { status, stderr } = await exec(outside, ['get']);
        expect(status).toEqual(2);
        expect(stderr).toContain('--scope grove');
        expect(stderr).toMatchSnapshot();
      });
      then('with the grove asked for, it lists the same one', async () => {
        const { status, stdout } = await exec(outside, [
          ...['get', '--scope', 'grove'],
        ]);
        expect(status).toEqual(0);
        expect(stdout).toContain(HELLO);
        expect(stdout.replace(/· in \/\S+/g, '· in <peer>')).toMatchSnapshot();
      });
    });
    when('[t3] one worktree sees what binds a peer alone', () => {
      then('its lift says where to run it, and works there', async () => {
        await exec(peer, [
          ...['set', '--skill', 'say.hello', '--trigg', 'cron://PT1H'],
          ...['--reason', 'it thrashes the disk', '--mode', 'apply'],
        ]);
        const { stdout } = await exec(cwd, ['get', '--scope', 'grove']);
        const [, ofPeer = ''] = stdout.split(`· in ${peer}`);
        expect(ofPeer).toContain(
          'in that worktree, once its reason is gone, lift it with',
        );
        expect(ofPeer).toMatchSnapshot();

        // the command as it is printed, run in that worktree
        const [, args = ''] =
          /rhx roles mech quarantine (del .+)/.exec(ofPeer) ?? [];
        const done = await exec(peer, args.split(' '));
        expect(done.stderr).toEqual('');
        expect(done.status).toEqual(0);
        const left = await exec(cwd, ['get', '--scope', 'grove']);
        expect(left.stdout).not.toContain(`· in ${peer}`);
      });
    });
  });

  given('[case5] a shell with no runtime dir, where a marker refuses', () => {
    const cwd = genRepo('no-runtime');
    const execThere = (args: string[]) =>
      exec(cwd, args, CLONE, { XDG_RUNTIME_DIR: '/nowhere' });
    const ofHello = ['--skill', 'say.hello', '--trigg', 'call'];
    when('[t0] one is set there by hand', () => {
      then('it is set on disk, and a shell with one sees it too', async () => {
        const done = await execThere([
          ...['set', ...ofHello, '--reason', 'it thrashes the disk'],
          ...['--mode', 'apply'],
        ]);
        expect(done.stderr).toEqual('');
        expect(done.status).toEqual(0);
        expect(done.stdout).toMatchSnapshot();
        expect((await exec(cwd, ['get'])).stdout).toContain('1 quarantined');
      });
    });
    when('[t1] it is asked for there', () => {
      then('get says why, and the command that lifts it', async () => {
        const said = await execThere(['get']);
        expect(said.status).toEqual(0);
        expect(said.stdout).toContain('1 quarantined');
        expect(said.stdout).toContain(
          `rhx roles mech quarantine del --skill ${HELLO} --trigg call --mode apply`,
        );
        expect(said.stdout).toMatchSnapshot();
      });
    });
    when('[t2] someone there is on it', () => {
      then('snooze quiets it', async () => {
        const said = await execThere(['snooze', ...ofHello, '--reason', 'me']);
        expect(said.status).toEqual(0);
        expect(said.stdout).toMatchSnapshot();
      });
    });
    when('[t3] it is lifted there', () => {
      then('del lifts it, with no human and no login', async () => {
        const plan = await execThere(['del', ...ofHello]);
        expect(plan.status).toEqual(0);
        const done = await execThere(['del', ...ofHello, '--mode', 'apply']);
        expect(done.stderr).toEqual('');
        expect(done.status).toEqual(0);
        expect(done.stdout).toMatchSnapshot();
        const after = await execThere(['get']);
        expect(after.stdout).toContain('0 quarantined');
      });
    });
    when('[t4] one of the whole grove is set and lifted there', () => {
      then('both acts are done', async () => {
        const ofGrove = ['--skill', 'say.hello', '--scope', 'grove'];
        const set = await execThere([
          ...['set', ...ofGrove, '--reason', 'x', '--mode', 'apply'],
        ]);
        expect(set.status).toEqual(0);
        const del = await execThere(['del', ...ofGrove, '--mode', 'apply']);
        expect(del.status).toEqual(0);
        expect((await execThere(['get'])).stdout).toContain('0 quarantined');
      });
    });
  });
});
