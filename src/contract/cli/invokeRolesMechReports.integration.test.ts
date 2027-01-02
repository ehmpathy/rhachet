import { now as getNow, type IsoDuration, subDuration } from 'iso-time';
import { given, then, when } from 'test-fns';

import { genSampleMechRecord } from '@src/.test/assets/genSampleMechRecord';
import {
  genSampleRepoWithMechs,
  type SAMPLE_MECH_FILES,
} from '@src/.test/assets/genSampleRepoWithMechs';
import { execCliVerbWithin } from '@src/.test/infra/execCliVerbWithin';
import { genTempDirPhysical } from '@src/.test/infra/genTempDirPhysical';
import { getUntilSo } from '@src/.test/infra/getUntilSo';
import { useSampleMechTrees } from '@src/.test/infra/useSampleMechTrees';
import { daoMechLedger } from '@src/access/daos/daoMechLedger';
import { daoMechQuarantineOrder } from '@src/access/daos/daoMechQuarantineOrder';
import { MechQuarantineOrder } from '@src/domain.objects/mech/MechQuarantineOrder';
import { asMechTreeHash } from '@src/domain.operations/mech/tree/asMechTreeHash';
import { genMechTreeDir } from '@src/domain.operations/mech/tree/genMechTreeDir';
import { CLONE_ENV_KEYS } from '@src/utils/cloneEnvKeys';

import { mkdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { invokeRolesMech } from './invokeRolesMech';

const HELLO = 'skill://repo=.this/role=any/skill=say.hello';
const OWNER_ANY = { kind: 'role', role: { repo: '.this', role: 'any' } };
const WAX = 'skill://repo=surfschool/role=surfer/skill=wax.board';
const CLONE = '0c1d2e3f-0000-4000-8000-000000000001';

describe('rhx roles mech cost | statistics | ledger', () => {
  const { home, ledger } = useSampleMechTrees({ slug: 'verb-reports' });
  const dirs: string[] = [];
  const genRepo = (
    name: string,
    files: Partial<Record<keyof typeof SAMPLE_MECH_FILES, string[]>> = {},
  ): string => {
    const { gitroot } = genSampleRepoWithMechs({
      slug: `verb-reports-${name}`,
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

  /** a record of so long ago, in the ledger of this home */
  const put = (
    ago: IsoDuration,
    input: Omit<Parameters<typeof genSampleMechRecord>[0], 'at'>,
  ): void => {
    const at = subDuration(getNow(), ago);
    const slug =
      input.slug ?? `0a1b2c3d-${at.replace(/\D/g, '')}-${JSON.stringify(ago)}`;
    daoMechLedger.append({
      record: {
        ...genSampleMechRecord({ at: '14:00', ...input, slug }),
        occurredAt: at,
        observedAt: at,
      },
      now: at,
    });
  };

  /** one verb, and what it said with each path and each time out of it */
  const exec = async (cwd: string, args: string[]) => {
    const { stdout, stderr, status } = await execCliVerbWithin({
      args: ['roles', 'mech', ...args],
      cwd,
      env: { [CLONE_ENV_KEYS.serial]: '' },
      register: (program) =>
        invokeRolesMech({ command: program.command('roles') }),
    });
    const asPlain = (text: string): string =>
      text
        .split(cwd)
        .join('<tree>')
        .split(home)
        .join('<home>')
        .replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, '<time>')
        .replace(/back to \d{4}-\d\d-\d\d/g, 'back to <day>')
        .replace(/"tree8": "[0-9a-f]{8}"/g, '"tree8": "<tree8>"')
        .replace(/"shortFrom": ?"[\d-]+"/g, '"shortFrom": "<day>"')
        .replace(/"boxShare": [\d.e+-]+/g, '"boxShare": "<share>"')
        .replace(/0a1b2c3d-\d+-\\"P[\w.]+\\"/g, '<slug>')
        .replace(/· [\dhms. ]+ ago/g, '· <age> ago')
        .replace(/[\d.]+% of this box/g, '<share> of this box');
    return { stdout: asPlain(stdout), stderr: asPlain(stderr), status };
  };

  given(
    '[case1] a worktree with no invocation yet, and an empty ledger',
    () => {
      const cwd = genRepo('fresh');
      when('[t0] each report is asked', () => {
        then('each says so, names --scope grove, and exits 0', async () => {
          for (const verb of ['cost', 'statistics', 'ledger']) {
            const said = await exec(cwd, [verb]);
            expect(said.status).toEqual(0);
            expect(said.stdout).toContain('no invocation is on record here');
            expect(said.stdout).toContain('--scope grove');
            expect(said.stdout).toMatchSnapshot(verb);
          }
        });
      });
      when('[t1] outside every repo', () => {
        then('it exits 2 and names the flag; with it, it answers', async () => {
          const outside = genTempDirPhysical({ slug: 'verb-outside' });
          for (const verb of ['cost', 'statistics', 'ledger']) {
            const said = await exec(outside, [verb]);
            expect(said.status).toEqual(2);
            expect(said.stderr).toContain('--scope grove');
            expect(said.stderr).toMatchSnapshot(`${verb} outside a repo`);
            expect(
              (await exec(outside, [verb, '--scope', 'grove'])).status,
            ).toEqual(0);
          }
        });
      });
    },
  );

  given('[case2] a worktree with budgets, and some days of invocations', () => {
    const cwd = genRepo('busy', {
      own: [
        'skills:',
        '  say.hello:',
        '    budget:',
        '      time:',
        "        cpu: 'PT2S'",
        "        wall: 'PT5S'",
        '      reason: twice its max',
        'budget:',
        '  sum:',
        '    iron:',
        '      ram:',
        "        size: 'GiB 4'",
        '  per:',
        '    default:',
        '      iron:',
        '        ram:',
        "          size: 'MiB 512'",
      ],
    });
    const tree8 = asMechTreeHash({ path: cwd });
    beforeAll(() => {
      const asUse = (of: string) => ({
        of,
        node: 'b007b007.4242',
        iron: {
          cpu: { rate: 'CORE 2.1' as const },
          ram: { size: { now: 'GiB 2.9' as const, max: 'GiB 3.5' as const } },
        },
        proc: { width: 'TASK 9' as const },
      });
      const sums = { tree8, role: asUse('.this.any'), repo: asUse('*') };
      const invoked = { skill: HELLO, trigg: 'call' as const };
      put('P2D', { tree: cwd, invoked, cpu: 'PT0.34S', wall: 'PT1.9S', sums });
      put('PT3H', {
        tree: cwd,
        invoked,
        clone: CLONE,
        cpu: 'PT0.61S',
        wall: 'PT4.21S',
        sums,
      });
      put('PT2H', {
        tree: cwd,
        invoked,
        outcome: { watch: 'watched', how: 'refused', cause: 'skill-full' },
      });
      put('PT30M', { tree: cwd, clone: CLONE, left: ['bash tide.watch.sh'] });
      put('PT20M', {
        tree: cwd,
        slug: 'a-tick-1',
        invoked: {
          skill: WAX,
          trigg: 'cron://PT1H',
          invoke: 'rhx wax.board',
          trigg8: '5c1f09aa',
        },
        outcome: { watch: 'watched', how: 'cancelled', cause: 'time.cpu' },
        strike: {
          kind: 'invocation',
          key: 'time.cpu',
          used: 'PT2.2S',
          limit: { value: 'PT2S', from: 'skill' },
        },
        cpu: 'PT2.2S',
        freed: {
          iron: { ram: { size: 'MiB 40' } },
          proc: { depth: 'TASK 3' },
        },
      });
      put('PT10M', { tree: '/a/peer', cpu: 'PT50S' });
    });

    when('[t0] cost is asked', () => {
      then(
        'each budget is beside what was used, and what to look at is marked',
        async () => {
          const said = await exec(cwd, ['cost']);
          expect(said.stderr).toEqual('');
          expect(said.status).toEqual(0);
          expect(said.stdout).toContain('budget PT2S');
          expect(said.stdout).toContain('far above, at 3.3x the max');
          expect(said.stdout).toContain('near, at 84% of its budget');
          expect(said.stdout).toContain("from its role's budget.per.default");
          expect(said.stdout).toContain('left a process alive in 1 of 1');
          expect(said.stdout).toContain('repo=.mods/role=surfer/mech.yml');
          expect(said.stdout).toContain('never past MiB 3584');
          expect(said.stdout).toMatchSnapshot();
        },
      );
      then(
        '--skill, --role, and --trigg narrow it; the box is wider',
        async () => {
          const hello = await exec(cwd, ['cost', '--skill', 'say.hello']);
          expect(hello.stdout).toContain(HELLO);
          expect(hello.stdout).not.toContain(WAX);
          expect(hello.stdout).toMatchSnapshot('cost --skill');
          const surfer = await exec(cwd, ['cost', '--role', 'surfer']);
          expect(surfer.stdout).not.toContain(HELLO);
          expect(surfer.stdout).toContain(WAX);
          expect(surfer.stdout).toMatchSnapshot('cost --role');
          const cron = await exec(cwd, ['cost', '--trigg', 'cron://PT1H']);
          expect(cron.stdout).toContain('· cron://PT1H · 1 invocation ·');
          expect(cron.stdout).not.toContain('· call ·');
          expect(cron.stdout).toMatchSnapshot('cost --trigg');
          const grove = await exec(cwd, ['cost', '--scope', 'grove']);
          expect(grove.stdout).toContain(`${WAX} · call · 2 invocations`);
        },
      );
      then(
        'a skill that no one has, or a trigg that is none, is refused',
        async () => {
          for (const args of [
            ['cost', '--skill', 'say.hellp'],
            ['ledger', '--skill', 'say.hellp'],
            ['cost', '--trigg', 'bogus'],
          ]) {
            const said = await exec(cwd, args);
            expect(said.status).toEqual(2);
            expect(said.stderr).toMatchSnapshot(args.join(' '));
          }
        },
      );
      then('a role that no one has is refused, with the nearest', async () => {
        const said = await exec(cwd, ['cost', '--role', 'surfr']);
        expect(said.status).toEqual(2);
        expect(said.stderr).toContain('surfer');
        expect(said.stderr).toMatchSnapshot();
      });
      then('a machine reads the same figures by field', async () => {
        const { stdout } = await exec(cwd, ['cost', '--output', 'json']);
        const { mechs, sums } = JSON.parse(stdout);
        expect(mechs[0]).toMatchObject({
          skill: HELLO,
          trigg: 'call',
          invocations: 3,
          refused: 1,
        });
        expect(sums[0].owner).toEqual(OWNER_ANY);
        expect(sums[0].keys).toContainEqual({
          key: 'iron.ram.size',
          budget: 'GiB 4',
          max: { seen: 'MiB 2970', neverPast: 'MiB 3584' },
          sure: 'exact',
          counts: { what: 'node' },
        });
        expect(stdout).toMatchSnapshot();
      });
    });

    when('[t1] statistics is asked', () => {
      beforeAll(() => {
        const order = new MechQuarantineOrder({
          skill: WAX,
          trigg: 'cron://PT1H',
          clone: null,
          tree: cwd,
          set: { occurredAt: getNow(), by: { actor: null, clone: null } },
          grounds: { reason: 'it thrashes the disk' },
          liftedBefore: null,
        });
        daoMechQuarantineOrder.set({
          place: { kind: 'tree', tree: cwd },
          reach: order,
          order,
        });
      });
      then(
        'the quarantined are first, then who spent the most, and the watch last',
        async () => {
          const said = await exec(cwd, ['statistics']);
          expect(said.stderr).toEqual('');
          expect(said.status).toEqual(0);
          const at = [
            '1 quarantined',
            'the most cpu first',
            'the watch itself',
          ];
          const places = at.flatMap((text) => [said.stdout.indexOf(text)]);
          expect(places).toEqual([...places].sort((a, b) => a - b));
          expect(places).not.toContain(-1);
          expect(said.stdout).toContain('it ended 1 invocation');
          expect(said.stdout).toMatchSnapshot();
        },
      );
      then('by clone, each has the skills it spent it on', async () => {
        const said = await exec(cwd, ['statistics', '--by', 'clone']);
        expect(said.stdout).toContain('@:0c1d2e3f · cpu 1.11s');
        expect(said.stdout).toMatchSnapshot();
      });
      then('an unknown --by is refused, with each that there is', async () => {
        const said = await exec(cwd, ['statistics', '--by', 'colour']);
        expect(said.status).toEqual(2);
        expect(said.stderr).toContain('skill, trigg, clone, role');
        expect(said.stderr).toMatchSnapshot();
      });
      then('a machine reads the same by field, each figure apart', async () => {
        const { stdout } = await exec(cwd, ['statistics', '--output', 'json']);
        expect(JSON.parse(stdout).by).toEqual('skill');
        expect(stdout).toMatchSnapshot();
      });
    });

    when('[t2] the ledger is asked', () => {
      then(
        'each record is a line, the newest last, a refused one too',
        async () => {
          const said = await exec(cwd, ['ledger', '--since', 'P7D']);
          expect(said.status).toEqual(0);
          expect(said.stdout).toContain('refused, skill-full');
          expect(said.stdout).toContain('struck, on time.cpu');
          expect(said.stdout).toContain('5 records');
          expect(said.stdout).toMatchSnapshot();
        },
      );
      then('it is picked by clone, by trigg, and by any cause', async () => {
        const asSaid = async (args: string[]): Promise<string> =>
          (await exec(cwd, ['ledger', '--since', 'P7D', ...args])).stdout;
        const asCount = async (args: string[]): Promise<string | undefined> =>
          (await asSaid(args)).split('\n').at(-1);
        const picks: [string[], string][] = [
          [['--clone', `@:${CLONE}`], '2 records'],
          [['--trigg', 'cron://PT1H'], '1 record'],
          [['--cause', 'skill-full'], '1 record'],
          [['--cause', 'time.cpu'], '1 record'],
          [['--scope', 'grove'], '6 records'],
        ];
        for (const [args, count] of picks) {
          expect(await asCount(args)).toContain(count);
          expect(await asSaid(args)).toMatchSnapshot(
            `ledger ${args.join(' ')}`,
          );
        }
      });
      then('for a machine, it is a record per line', async () => {
        const { stdout } = await exec(cwd, ['ledger', '--output', 'json']);
        const records = stdout
          .split('\n')
          .flatMap((line) => [JSON.parse(line)]);
        expect(records).toHaveLength(2);
        expect(records[1]).toMatchObject({ slug: 'a-tick-1' });
        expect(stdout).toMatchSnapshot();
      });
    });

    when('[t3] one invocation is asked for by its name', () => {
      then('its record, and why its words are not there', async () => {
        const said = await exec(cwd, ['ledger', '--invocation', 'a-tick-1']);
        expect(said.status).toEqual(0);
        expect(said.stdout).toContain('the journal has none by its name');
        expect(said.stdout).toMatchSnapshot();
      });
      then('for a call, that no copy of its words is kept', async () => {
        put('PT5M', { tree: '/a/peer', slug: 'a-call-1' });
        const said = await exec(cwd, ['ledger', '--invocation', 'a-call-1']);
        expect(said.status).toEqual(0);
        expect(said.stdout).toContain('no copy is kept');
        expect(said.stdout).toMatchSnapshot();
      });
      then('for one that left processes, which those were', async () => {
        put('PT5M', {
          ...{ tree: '/a/peer', slug: 'a-call-2' },
          left: ['bash tide.watch.sh', 'node tide.serve.js'],
        });
        const said = await exec(cwd, ['ledger', '--invocation', 'a-call-2']);
        expect(said.status).toEqual(0);
        expect(said.stdout).toContain(
          'it left = bash tide.watch.sh, node tide.serve.js',
        );
        expect(said.stdout).toMatchSnapshot();
      });
      then('for a refused one, that it never began', async () => {
        put('PT4M', {
          tree: '/a/peer',
          slug: 'a-refusal-1',
          outcome: { watch: 'watched', how: 'refused', cause: 'skill-full' },
        });
        const said = await exec(cwd, ['ledger', '--invocation', 'a-refusal-1']);
        expect(said.status).toEqual(0);
        expect(said.stdout).toContain('it never began');
        expect(said.stdout).toMatchSnapshot();
      });
      then('a machine reads one as a record and its words', async () => {
        const said = await exec(cwd, [
          'ledger',
          '--invocation',
          'a-tick-1',
          '--output',
          'json',
        ]);
        expect(said.status).toEqual(0);
        expect(Object.keys(JSON.parse(said.stdout))).toEqual([
          'record',
          'words',
        ]);
        expect(said.stdout).toMatchSnapshot();
      });
      then('one that is on no record is refused', async () => {
        const said = await exec(cwd, ['ledger', '--invocation', 'none-such']);
        expect(said.status).toEqual(2);
        expect(said.stderr).toMatchSnapshot();
      });
      then('beside a pick of many it is refused', async () => {
        const said = await exec(cwd, [
          'ledger',
          '--invocation',
          'a-tick-1',
          '--skill',
          'wax.board',
        ]);
        expect(said.status).toEqual(2);
        expect(said.stderr).toContain('leave --skill out');
        expect(said.stderr).toMatchSnapshot();
      });
    });

    when('[t4] each report is asked of the grove, or of no real span', () => {
      then('with --scope grove, its head says it reads the box', async () => {
        for (const verb of ['cost', 'statistics', 'ledger']) {
          const said = await exec(cwd, [verb, '--scope', 'grove']);
          expect(said.status).toEqual(0);
          expect(said.stdout).toContain('scope = grove');
          expect(
            said.stdout.split('\n').slice(0, 3).join('\n'),
          ).toMatchSnapshot(verb);
        }
      });
      then('a --since that is no span is refused, with the forms', async () => {
        for (const verb of ['cost', 'statistics', 'ledger']) {
          const said = await exec(cwd, [verb, '--since', 'nonsense']);
          expect(said.status).toEqual(2);
          expect(said.stderr).toContain('--since takes a span');
          expect(said.stderr).toMatchSnapshot(verb);
        }
      });
    });
  });

  given('[case3] a disk sum, and one skill of two with a disk key', () => {
    const cwd = genRepo('disk', {
      own: [
        "budget: { sum: { iron: { disk: { size: 'GiB 1' } } } }",
        "skills: { say.hello: { budget: { iron: { disk: { size: 'MiB 64' } } } } }",
      ],
    });
    beforeAll(() => {
      const invoked = { skill: HELLO, trigg: 'call' as const };
      for (const [ago, size] of [
        ['PT3H', 'MiB 60'],
        ['PT2H', 'MiB 12'],
      ] as const) {
        const use = { size, rate: 'MiB/s 5' } as const;
        const diskSums = { role: use, repo: use };
        put(ago, { tree: cwd, invoked, disk: use, diskSums });
      }
    });
    when('[t0] cost is asked', () => {
      then('that sum names the skill it counts, and no other', async () => {
        const said = await exec(cwd, ['cost']);
        expect(said.stderr).toEqual('');
        const { sums } = JSON.parse(
          (await exec(cwd, ['cost', '--output', 'json'])).stdout,
        );
        expect(sums[0].owner).toEqual(OWNER_ANY);
        expect(sums[0].keys).toContainEqual({
          key: 'iron.disk.size',
          budget: 'GiB 1',
          max: { seen: 'MiB 60', neverPast: null },
          sure: 'exact',
          counts: { what: 'dirs', skills: [HELLO] },
        });
        expect(said.stdout).toMatchSnapshot();
      });
    });
    when('[t1] statistics is asked', () => {
      then('it has what that dir had in it last', async () => {
        const said = await exec(cwd, ['statistics']);
        expect(said.stdout).toContain(`${HELLO} · MiB 12 in its own dir`);
        expect(said.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case4] someone who follows the ledger', () => {
    when('[t0] records land, and the day’s file is closed in between', () => {
      then('each new one comes once, and none from before', async () => {
        put('PT5M', { slug: 'before' });
        const seen: string[] = [];
        const reader = { is: 'here' as 'here' | 'gone' };
        const done = daoMechLedger.follow(
          {
            scope: { kind: 'grove' },
            every: 'PT0.02S',
            getReader: () => reader.is,
            now: getNow,
          },
          (record) => {
            if ('slug' in record) seen.push(record.slug);
          },
        );
        try {
          put('PT0S', { slug: 'one' });
          put('PT0S', { slug: 'two' });
          await getUntilSo(() => seen.length >= 2);
          const day = getNow().slice(0, 10);
          renameSync(
            join(ledger, `${day}.jsonl`),
            join(ledger, `${day}.9.jsonl`),
          );
          put('PT0S', { slug: 'three' });
          await getUntilSo(() => seen.length >= 3);
        } finally {
          reader.is = 'gone';
          await done;
        }
        expect(seen).toEqual(['one', 'two', 'three']);
      });
    });
  });
});
