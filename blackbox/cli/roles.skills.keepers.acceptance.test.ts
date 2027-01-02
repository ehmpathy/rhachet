import { ConstraintError } from 'helpful-errors';
import { given, then, useBeforeAll, when } from 'test-fns';

import { genTestRepoOfMechs } from '@/blackbox/.test/infra/genTestRepoOfMechs';
import { getUntilSoWithin } from '@/blackbox/.test/infra/getUntilSoWithin';
import { getUntilSo } from '@src/.test/infra/getUntilSo';

import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

jest.setTimeout(240_000);

const IMAGE = 'bash:3.2';
const TESTDB = 'skill://repo=.this/role=any/skill=use.testdb';

/** the server: it does as `/sea/does` says, till it is told otherwise */
const SERVER = [
  'while :; do',
  '  case "$(cat /sea/does 2> /dev/null)" in',
  '    leak) tail /dev/zero; echo > /sea/leaked ;;',
  '    crowd) for n in $(seq 60); do sleep 300 & echo $n > /sea/count; done ;;',
  '  esac',
  '  sleep 0.2',
  'done',
];

const docker = (...args: string[]): string => {
  const said = spawnSync('docker', args, { env: process.env });
  return said.status === 0 ? said.stdout.toString('utf8').trim() : '';
};
const pause = (ms: number): Promise<void> =>
  new Promise((done) => setTimeout(done, ms));

/**
 * .what = a database that a skill keeps up, by a container that docker restarts, through all that may come of it
 */
describe('roles.skills.keepers.acceptance', () => {
  given('[case1] a skill that keeps a container up', () => {
    const container = `rhachetsea${randomBytes(4).toString('hex')}`;
    const repo = useBeforeAll(async () => {
      if (docker('image', 'inspect', IMAGE) === '')
        throw new ConstraintError(
          `this test needs a rootless docker that has ${IMAGE}`,
          {
            hint: `dockerd-rootless-setuptool.sh install, then docker pull ${IMAGE}`,
          },
        );
      const made = genTestRepoOfMechs({
        slug: 'mech-keepers',
        skills: {
          'use.testdb': [
            `docker start ${container} > /dev/null 2>&1 && echo found && exit 0`,
            `docker run -d --name ${container} --pull never --network none --restart always \\`,
            `  -v "$PWD/sea:/sea" ${IMAGE} -c "$(cat server.sh)" > /dev/null && echo started`,
          ].join('\n'),
          'say.hello': 'echo hello',
          'test.all': [
            './node_modules/.bin/rhx use.testdb',
            'echo > sea/at-work',
            'sleep 60',
          ].join('\n'),
          'sea.check': 'cat > /dev/null\n./node_modules/.bin/rhx use.testdb',
        },
        mech: [
          'triggs:',
          '  cron:',
          '    - source: rhx get cron://P1W --output echo',
          '      invoke: rhx sea.check',
          '  sock:',
          '    - source: rhx get sock://sea.events --output echo',
          '      filter: null',
          '      invoke: rhx sea.check',
          'skills:',
          '  use.testdb:',
          '    keeper: { reason: tests in later turns share one postgres }',
          "    budget: { iron: { ram: { size: 'MiB 64' } }, proc: { depth: TASK 40 } }",
          '  test.all: { budget: { time: { wall: PT12S } } }',
        ],
      });
      mkdirSync(join(made.gitroot, 'sea'));
      made.put('server.sh', SERVER);
      return made;
    });
    afterAll(() => {
      docker('rm', '-f', container);
      repo.teardown();
    });

    const sea = (name: string): string => join(repo.gitroot, 'sea', name);
    const tell = (word: string): void => writeFileSync(sea('does'), word);

    /** its first process, which is another one after a restart; '' where it is down */
    const getPid = (): string =>
      docker('top', container, '-o', 'pid').split('\n')[1]?.trim() ?? '';
    const keepers = (...args: string[]) =>
      repo.rhx(['roles', 'skills', 'keepers', ...args]);
    const getStops = (): Record<string, unknown>[] =>
      repo.getAllRecords().filter((one) => one.kind === 'keeper-stop');

    when('[t0] it was up before, by hand', () => {
      const said = useBeforeAll(async () => {
        docker(
          ...['run', '-d', '--name', container, '--pull', 'never'],
          ...['--network', 'none', IMAGE, '-c', 'sleep 600'],
        );
        return repo.rhx(['use.testdb']);
      });

      then('the call goes well, and is told what no limit binds', () => {
        expect(said.exit).toEqual(0);
        expect(said.stdout).toContain('found\n');
        expect(said.stderr).toContain('outside its box');
        expect(
          repo.asPlain(said.stderr).split(container).join('<container>'),
        ).toMatchSnapshot();
      });
      then('it keeps naught up in its box, and get says so', async () => {
        docker('rm', '-f', container);
        const seen = await keepers('get');
        expect(seen.exit).toEqual(0);
        expect(seen.stdout).toContain('box = empty');
        expect(repo.asPlain(seen.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] it is called, twice', () => {
      const said = useBeforeAll(async () => {
        const first = await repo.rhx(['use.testdb']);
        const pid = getPid();
        return { first, pid, second: await repo.rhx(['use.testdb']) };
      });

      then('each is over at once, and one container is up', () => {
        expect(said.first).toMatchObject({ exit: 0, stderr: '' });
        expect(said.first.stdout).toContain('started\n');
        expect(said.second).toMatchObject({ exit: 0, stderr: '' });
        expect(said.second.stdout).toContain('found\n');
        expect(said.pid).not.toEqual('');
        expect(getPid()).toEqual(said.pid);
      });
      then('get says why it is up, and what it uses', async () => {
        const seen = await keepers('get');
        expect(seen.exit).toEqual(0);
        expect(seen.stdout).toContain('tests in later turns share one postgres');
        expect(repo.asPlain(seen.stdout)).toMatchSnapshot();
      });
      then('the skills of its role say which is a keeper', async () => {
        const seen = await repo.rhx(['roles', 'skills', 'get']);
        expect(seen.exit).toEqual(0);
        expect(seen.stdout).toContain(
          'use.testdb · keeper = tests in later turns share one postgres',
        );
        expect(repo.asPlain(seen.stdout)).toMatchSnapshot();
      });
      then('its cost is told with what is up now', async () => {
        const { stdout } = await repo.rhx([
          ...['roles', 'mech', 'cost', '--skill', 'use.testdb'],
        ]);
        expect(stdout).toContain(
          'keeper = tests in later turns share one postgres',
        );
        expect(stdout).toContain('with what is up now');
        expect(stdout).toMatch(
          /iron\.ram\.size, of its box += budget MiB 64 .*max /,
        );
      });
      then('get says the same to a machine', async () => {
        const { stdout } = await keepers('get', '--output', 'json');
        const [, text = ''] = /^[^{]*(\{[\s\S]*)$/.exec(stdout) ?? [];

        // each figure is measured, so its field is kept and its value is not
        expect(
          repo
            .asPlain(JSON.stringify(JSON.parse(text), null, 2))
            .replace(/("used": "[A-Z]+ )[\d.]+/gi, '$1<number>'),
        ).toMatchSnapshot();
        expect(JSON.parse(text)).toMatchObject({
          keepers: [
            { skill: TESTDB, box: { kind: 'up', filled: { trigg: 'call' } } },
          ],
        });
      });
    });

    when('[t2] a skill that calls it is past its own budget', () => {
      then('that one is ended, and the database stays up', async () => {
        const pid = getPid();
        const said = await repo.rhx(['test.all']);
        expect(said.exit).toEqual(201);
        expect(existsSync(sea('at-work'))).toEqual(true);
        expect(getPid()).toEqual(pid);
      });
      then('a cron and a sock whose skill calls it share it', async () => {
        const pid = getPid();
        expect((await repo.rhx(['init'])).exit).toEqual(0);
        const getChecks = (): Record<string, unknown>[] =>
          repo
            .getAllRecords()
            .filter((one) =>
              JSON.stringify(one.invoked ?? null).includes('skill=sea.check"'),
            );
        repo.wakeWeekly({ weeks: 1, wait: 'till-it-ends' });
        const sent = await repo.rhx([
          ...['set', 'sock://sea.events', '--what', '{"exid":"1","body":null}'],
        ]);
        expect(sent).toMatchObject({ exit: 0, stderr: '' });
        await getUntilSoWithin(() => getChecks().length === 2);
        expect(getChecks()).toMatchObject([
          {
            invoked: { trigg: 'cron://P1W' },
            outcome: { how: 'ended', exit: 0 },
            strike: null,
          },
          {
            invoked: { trigg: 'sock://sea.events' },
            outcome: { how: 'ended', exit: 0 },
            strike: null,
          },
        ]);
        expect(getPid()).toEqual(pid);
      });
    });

    when('[t3] the database passes its ram, with no one beside it', () => {
      const said = useBeforeAll(async () => {
        tell('leak');
        await getUntilSo(() => existsSync(sea('leaked')));
        tell('');
        return repo.rhx(['say.hello']);
      });

      then('the next skill runs, and is struck for none of it', async () => {
        expect(said).toMatchObject({ exit: 0, stderr: '' });
        expect(said.stdout).toContain('hello\n');
        await getUntilSo(() => getStops().length > 0);
        expect(getStops()).toMatchObject([
          {
            invoked: { skill: TESTDB, trigg: 'call' },
            strike: { key: 'iron.ram.size' },
          },
        ]);
      });
      then('the ledger has it as the keeper’s own', async () => {
        const ledger = await repo.rhx([
          ...['roles', 'mech', 'ledger', '--skill', 'use.testdb'],
        ]);
        expect(ledger.stdout).toContain(
          'what it kept up was struck, on iron.ram.size',
        );
      });
    });

    when('[t4] it breaks twice more', () => {
      const said = useBeforeAll(async () => {
        // more tasks than it may have
        tell('crowd');
        await getUntilSo(
          () =>
            existsSync(sea('count')) &&
            Number(readFileSync(sea('count'), 'utf8')) > 34,
        );
        await pause(500);
        tell('');
        await repo.rhx(['say.hello']);
        await getUntilSo(() => getStops().length > 1);

        // filled anew by this call, never by docker: its leak is one more, though a minute isn't over
        await keepers('del', '--skill', 'use.testdb');
        await repo.rhx(['use.testdb']);
        await getUntilSo(() => getPid() !== '');
        rmSync(sea('leaked'), { force: true });
        tell('leak');
        await getUntilSo(() => existsSync(sea('leaked')));
        tell('');
        await repo.rhx(['say.hello']);
        await getUntilSo(() => getStops().length > 2);
        await getUntilSo(() => getPid() === '');
        return {
          call: await repo.rhx(['use.testdb']),
          get: await keepers('get'),
        };
      });

      then('it is quarantined, and its call is refused', () => {
        expect(said.call.exit).toEqual(2);
        expect(said.call.stdout).not.toContain('started');
        expect(repo.asPlain(said.call.stderr)).toMatchSnapshot();
      });
      then('its box is shut, and get says so', () => {
        expect(said.get.stdout).toContain('shut, and no process lives in it');
        expect(repo.asPlain(said.get.stdout)).toMatchSnapshot();
      });
      then('docker can’t start it again', () => {
        docker('start', container);
        expect(getPid()).toEqual('');
      });
    });

    when('[t5] it is lifted, and called', () => {
      then('it starts fresh', async () => {
        const lift = await repo.rhx([
          ...['roles', 'mech', 'quarantine', 'del'],
          ...['--skill', 'use.testdb', '--mode', 'apply'],
        ]);
        expect(lift.exit).toEqual(0);
        docker('rm', '-f', container);
        const said = await repo.rhx(['use.testdb']);
        expect(said).toMatchObject({ exit: 0, stderr: '' });
        expect(getPid()).not.toEqual('');
      });
    });

    when('[t6] what it keeps up is ended by hand', () => {
      const said = useBeforeAll(async () =>
        keepers('del', '--skill', 'use.testdb'),
      );

      then('it is told what starts it again', () => {
        expect(said.exit).toEqual(0);
        expect(repo.asPlain(said.stdout)).toMatchSnapshot();
      });
      then('the same again tells a machine that it was shut, and is as it was', async () => {
        const again = await keepers('del', '--skill', 'use.testdb', '--output', 'json');
        expect(again.exit).toEqual(0);
        const [, text = ''] = /^[^{]*(\{[\s\S]*)$/.exec(again.stdout) ?? [];
        expect(repo.asPlain(JSON.stringify(JSON.parse(text), null, 2))).toMatchSnapshot();
      });
      then('it is down, and 15 seconds later too, unstruck', async () => {
        const stops = getStops().length;
        expect(getPid()).toEqual('');
        await pause(15_000);
        expect(getPid()).toEqual('');
        expect(getStops()).toHaveLength(stops);
        const { stdout } = await repo.rhx([
          ...['roles', 'mech', 'quarantine', 'get'],
        ]);
        expect(stdout).toContain('0 quarantined');
      });
      then('its next call starts it', async () => {
        const call = await repo.rhx(['use.testdb']);
        expect(call).toMatchObject({ exit: 0, stderr: '' });
        expect(getPid()).not.toEqual('');
      });
    });
  });

  given('[case2] words that name no keeper', () => {
    const repo = useBeforeAll(async () =>
      genTestRepoOfMechs({
        slug: 'mech-keepers-none',
        skills: { 'say.hello': 'echo hello' },
        mech: ['skills:', '  say.hello: { budget: { time: { wall: PT30S } } }'],
      }),
    );
    afterAll(() => repo.teardown());

    when('[t0] none is there', () => {
      then('get says that', async () => {
        const said = await repo.rhx(['roles', 'skills', 'keepers', 'get']);
        expect(said.exit).toEqual(0);
        expect(repo.asPlain(said.stdout)).toMatchSnapshot();
      });
    });
    when('[t1] the skills are asked for, and none is a keeper', () => {
      then('each is listed, for a person and for a machine', async () => {
        const tree = await repo.rhx(['roles', 'skills', 'get']);
        expect(tree.exit).toEqual(0);
        expect(repo.asPlain(tree.stdout)).toMatchSnapshot();
        const json = await repo.rhx(['roles', 'skills', 'get', '--output', 'json']);
        expect(json.exit).toEqual(0);
        const [, text = ''] = /^[^{]*(\{[\s\S]*)$/.exec(json.stdout) ?? [];
        expect(repo.asPlain(JSON.stringify(JSON.parse(text), null, 2))).toMatchSnapshot();
      });
      then('a role that is not here has none, and the fix is named', async () => {
        const said = await repo.rhx(['roles', 'skills', 'get', '--role', 'nobody']);
        expect(repo.asPlain(`${said.stdout}${said.stderr}`)).toMatchSnapshot();
      });
    });
    when('[t2] del has no name, or that of a plain skill', () => {
      then('each is refused, and the fix is named', async () => {
        const del = ['roles', 'skills', 'keepers', 'del'];
        for (const args of [del, [...del, '--skill', 'say.hello']]) {
          const said = await repo.rhx(args);
          expect(said.exit).toEqual(2);
          expect(repo.asPlain(said.stderr)).toMatchSnapshot();
        }
      });
    });
  });

  given('[case3] a shell with no runtime dir, where no keeper can be', () => {
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'mech-keepers-nowhere',
        skills: { 'tide.feed': 'echo up' },
        mech: ['skills:', "  tide.feed: { keeper: { reason: 'one feed for all' } }"],
      });
      made.env['XDG_RUNTIME_DIR'] = '/nowhere';
      return made;
    });
    afterAll(() => repo.teardown());

    when('[t0] its keepers are asked for, and one is to be ended', () => {
      then('each is refused, and how to have a runtime dir is named', async () => {
        const keepers = ['roles', 'skills', 'keepers'];
        for (const args of [
          [...keepers, 'get'],
          [...keepers, 'del', '--skill', 'tide.feed'],
        ]) {
          const said = await repo.rhx(args);
          expect(said.exit).toEqual(2);
          expect(said.stderr).toContain('loginctl enable-linger');
          expect(repo.asPlain(said.stderr)).toMatchSnapshot();
        }
      });
    });
  });
});