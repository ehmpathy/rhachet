import { given, then, useBeforeAll, when } from 'test-fns';

import { asMechLedgerReachMasked } from '@/blackbox/.test/infra/asMechLedgerReachMasked';
import { asMechReportFigureless } from '@/blackbox/.test/infra/asMechReportFigureless';
import { genTestRepoOfMechs } from '@/blackbox/.test/infra/genTestRepoOfMechs';
import { getUntilSo } from '@src/.test/infra/getUntilSo';

import { spawn } from 'node:child_process';
import { join } from 'node:path';

jest.setTimeout(180_000);

/**
 * .what = what the watch did by itself is by the hour it is asked, so which lines it has is no promise: all its own
 *   tasks, if any, are one placeholder line after the line of the settled
 */
const asUpkeepMasked = (text: string): string =>
  text
    .replace(
      /^( {6}├─ strikes, cuts, and hooks with no gate = .*\n)(?: {6}├─ its own \S+ = .*\n)*/gm,
      '$1      ├─ its own <task> = <span> · <records>\n',
    )
    .replace(/cpu again in .*/g, 'cpu again in <span>');

/** each skill with what is below it, sorted by name: the order is by what each used, which is about the same */
const asSkillsByName = (text: string): string =>
  text.replace(
    /(?: {3}│ {2}[├└]─ skill:.*\n(?: {3}│ {2}[│ ] {2}.*\n)*)+/g,
    (block) => {
      const branches = block
        .replace(/^( {3}│ {2})[├└](?=─ skill:)/gm, '$1├')
        .replace(/^( {3}│ {2}) (?= {2})/gm, '$1│')
        .split(/(?=^ {3}│ {2}├─ skill:)/m)
        .sort();

      // whichever is last once sorted ends the tree, where the report's own last did
      if (!/^ {3}│ {2}└─ skill:/m.test(block)) return branches.join('');
      const last = (branches.at(-1) ?? '')
        .replace(/^( {3}│ {2})├/, '$1└')
        .replace(/^( {3}│ {2})│/gm, '$1 ');
      return [...branches.slice(0, -1), last].join('');
    },
  );

/**
 * .what = a person asks what their skills cost, from the first call on
 */
describe('roles.mech.reports.acceptance', () => {
  given('[case1] a worktree where no skill was called yet', () => {
    const repo = useBeforeAll(async () =>
      genTestRepoOfMechs({
        slug: 'mech-reports',
        skills: {
          'say.hello': 'echo hello',
          'wax.board': 'for i in {1..20000}; do :; done',
          'nap.long': 'sleep 60',
        },
        mech: [
          'skills:',
          '  say.hello: { budget: { time: { wall: PT30S, cpu: PT20S } } }',
          '  nap.long: { budget: { time: { wall: PT0.5S } } }',
          'triggs:',
          '  hook:',
          '    - source: hook://brain.onStop',
          '      filter: null',
          '      invoke: rhx say.hello',
          '  cron:',
          '    - source: rhx get cron://PT1H --output echo',
          '      invoke: rhx wax.board',
          '  sock:',
          '    - source: rhx get sock://tide.events --output echo',
          '      filter: { what: high }',
          '      invoke: rhx say.hello',
        ],
      }),
    );
    afterAll(() => repo.teardown());

    when('[t0] each report is asked for', () => {
      then('each says there is none yet, and exits 0', async () => {
        for (const verb of ['cost', 'statistics', 'ledger']) {
          const said = await repo.rhx(['roles', 'mech', verb]);
          expect(said.exit).toEqual(0);
          expect(said.stdout).toContain('no invocation is on record here');
          expect(repo.asPlain(said.stdout)).toMatchSnapshot(verb);
        }
      });
    });

    when('[t1] skills are called, as one follows the ledger', () => {
      const seen = useBeforeAll(async () => {
        const lines: Buffer[] = [];
        const reader = spawn(
          join(repo.gitroot, 'node_modules/.bin/rhx'),
          ['roles', 'mech', 'ledger', '--follow'],
          { cwd: repo.gitroot, env: { ...process.env, HOME: repo.home } },
        );
        reader.stdout.on('data', (part: Buffer) => lines.push(part));
        const asText = (): string => Buffer.concat(lines).toString('utf8');
        await getUntilSo(() => asText().includes('ledger'));
        await repo.rhx(['say.hello']);
        await repo.rhx(['say.hello']);
        await repo.rhx(['wax.board']);
        await repo.rhx(['nap.long']);
        await getUntilSo(() => asText().includes('skill=nap.long'));
        const over = new Promise((done) => reader.once('close', done));
        reader.kill('SIGINT');
        await over;
        return { text: asText() };
      });

      then('each is printed as it lands', () => {
        const count = (slug: string): number =>
          seen.text.split(`skill=${slug}`).length - 1;
        expect(count('say.hello')).toEqual(2);
        expect(count('wax.board')).toEqual(1);
        expect(count('nap.long')).toEqual(1);
      });
      then('its head has the scope, and no span, as it looks at none', () => {
        expect(seen.text).not.toContain('span = ');
        const head = repo.asPlain(seen.text).split('\n').slice(0, 2);
        expect(head.join('\n')).toMatchSnapshot();
      });
    });

    when('[t2] cost is asked', () => {
      then('each skill has its figures beside its budget, or none', async () => {
        const said = await repo.rhx(['roles', 'mech', 'cost']);
        expect(said.exit).toEqual(0);
        expect(said.stdout).toContain(
          'skill=say.hello · call · 2 invocations',
        );
        expect(said.stdout).toContain('budget PT30S');
        expect(said.stdout).toContain(
          'skill=wax.board · call · 1 invocation · no budget',
        );

        // the mask below takes each mark out, so they are judged here: one far under its wall, and one that met it
        const lineOf = (budget: string): string =>
          said.stdout.split('\n').find((line) => line.includes(budget)) ?? '';
        expect(lineOf('budget PT30S')).toMatch(
          / · 👉 far above, at [\d.]+x the max$/,
        );
        expect(lineOf('budget PT0.5S')).toMatch(
          / · 👉 near, at \d+% of its budget$/,
        );
        expect(asMechReportFigureless(repo.asPlain(said.stdout))).toMatchSnapshot();
      });
      then('a machine reads the same by field', async () => {
        const said = await repo.rhx([
          ...['roles', 'mech', 'cost', '--output', 'json'],
        ]);
        const { mechs }: { mechs: { skill: string; invocations: number }[] } =
          JSON.parse(said.stdout.slice(said.stdout.indexOf('{')));
        const counts = Object.fromEntries(
          mechs.flatMap((one) => [
            [one.skill.split('skill=')[1], one.invocations],
          ]),
        );
        expect(counts).toEqual({
          'say.hello': 2,
          'wax.board': 1,
          'nap.long': 1,
        });
      });
    });

    when('[t3] statistics is asked', () => {
      then('who used the most, and what the watch itself did', async () => {
        const said = await repo.rhx(['roles', 'mech', 'statistics']);
        expect(said.exit).toEqual(0);
        expect(said.stdout).not.toContain('quarantined');
        expect(said.stdout).toContain('the watch itself');
        expect(said.stdout).toContain('it ended 1 invocation');
        const text = asSkillsByName(asUpkeepMasked(repo.asPlain(said.stdout)));
        expect(asMechReportFigureless(text)).toMatchSnapshot();
        const byClone = await repo.rhx([
          ...['roles', 'mech', 'statistics', '--by', 'clone'],
        ]);
        expect(byClone.stdout).toContain('no clone');
      });
    });

    when('[t4] the ledger is asked', () => {
      then('a line per call, and it is picked by skill', async () => {
        const said = await repo.rhx(['roles', 'mech', 'ledger']);
        expect(said.stdout).toContain('4 records');
        expect(said.stdout).toContain('cancelled, time.wall');

        // in the first hour of a utc day its span starts the day before, and it says so with a line more
        const text = asMechLedgerReachMasked(repo.asPlain(said.stdout));
        expect(asMechReportFigureless(text)).toMatchSnapshot();
        const one = await repo.rhx([
          ...['roles', 'mech', 'ledger', '--skill', 'wax.board'],
        ]);
        expect(one.stdout).toContain('1 record');
      });
      then('one call by its name, and where its words went', async () => {
        const record = repo
          .getAllRecords()
          .find((one) => JSON.stringify(one).includes('skill=say.hello'));
        const slug = String(record?.['slug']);
        const said = await repo.rhx([
          ...['roles', 'mech', 'ledger', '--invocation', slug],
        ]);
        expect(said.exit).toEqual(0);
        expect(said.stdout).toContain('no copy is kept');
        const text = repo.asPlain(said.stdout.split(slug).join('<slug>'));
        expect(asMechReportFigureless(text)).toMatchSnapshot();
      });
    });

    when('[t5] it is asked what is there, and what sets it to work', () => {
      then('each skill, by its role', async () => {
        const said = await repo.rhx(['roles', 'skills', 'get']);
        expect(said.exit).toEqual(0);
        expect(repo.asPlain(said.stdout)).toMatchSnapshot();
      });
      then('each trigg, by its address, or one kind alone', async () => {
        const init = await repo.rhx(['init', '--hooks']);
        expect(init.exit).toEqual(0);
        const said = await repo.rhx(['roles', 'triggs', 'get']);
        expect(said.exit).toEqual(0);
        expect(said.stdout).toContain('hook://brain.onStop');
        expect(said.stdout).toContain('cron://PT1H');
        expect(said.stdout).toContain('sock://tide.events');

        // a hook that a hash names has its command beside it
        expect(said.stdout).toMatch(
          /─ shell:\/\/\S+\/call=[0-9a-f]{8}\n.*─ its call = \S/,
        );
        expect(repo.asPlain(said.stdout)).toMatchSnapshot();
        const kinds = [
          ['hooks', 'hook://brain.onStop'],
          ['crons', 'cron://PT1H'],
          ['socks', 'sock://tide.events'],
        ];
        for (const [kind = '', address = ''] of kinds) {
          const one = await repo.rhx(['roles', 'triggs', kind, 'get']);
          expect(one.exit).toEqual(0);
          expect(one.stdout).toContain(address);
          for (const [, peer = ''] of kinds)
            if (peer !== address) expect(one.stdout).not.toContain(peer);
        }
      });
      then('one trigg by its address, and one skill by its name', async () => {
        const hook = await repo.rhx(['get', 'hook://brain.onStop']);
        expect(hook.exit).toEqual(0);
        expect(hook.stdout).toContain('skill=say.hello');
        expect(repo.asPlain(hook.stdout)).toMatchSnapshot('hook');
        const skill = await repo.rhx(['get', 'say.hello']);
        expect(skill.exit).toEqual(0);
        expect(skill.stdout).toContain('last ended');
        expect(repo.asPlain(skill.stdout)).toMatchSnapshot('skill');
      });
      then('an address that is none is refused, with the way out', async () => {
        const said = await repo.rhx(['get', 'cron://hourly']);
        expect(said.exit).toEqual(2);
        expect(said.stderr).toContain('rhx roles triggs get');
        expect(repo.asPlain(said.stderr)).toMatchSnapshot();
      });
    });

    when('[t6] a person slips at the command itself', () => {
      const slips = [
        {
          about: 'a skill with two letters swapped',
          args: ['cost', '--skill', 'wax.baord'],
          says: 'did you mean wax.board?',
        },
        {
          about: 'a span that is none',
          args: ['ledger', '--since', 'soon'],
          says: '--since takes a span, and "soon" is none',
        },
        {
          about: 'a quarantine with no reason',
          args: ['quarantine', 'set', '--skill', 'wax.board', '--mode', 'apply'],
          says: 'a quarantine by hand needs a reason',
        },
      ];
      for (const slip of slips)
        then(`${slip.about} is refused, with the way out`, async () => {
          const said = await repo.rhx(['roles', 'mech', ...slip.args]);
          expect(said.exit).toEqual(2);
          expect(said.stdout).toEqual('');
          expect(said.stderr).toContain(slip.says);
          expect(repo.asPlain(said.stderr)).toMatchSnapshot();
        });
      then('a quarantine with no --mode is a plan, so a lift finds none', async () => {
        const about = ['--skill', 'wax.board'];
        const verb = ['roles', 'mech', 'quarantine'];
        const plan = await repo.rhx([...verb, 'set', ...about, '--reason', 'a hole in the board']);
        expect(plan.exit).toEqual(0);
        expect(plan.stdout).toContain('to set it, use --mode apply');
        const lift = await repo.rhx([...verb, 'del', ...about, '--mode', 'apply']);
        expect(lift.exit).toEqual(2);
        expect(lift.stderr).toContain('no such quarantine is here to lift');
        expect(repo.asPlain(lift.stderr)).toMatchSnapshot();
      });
    });
  });
});
