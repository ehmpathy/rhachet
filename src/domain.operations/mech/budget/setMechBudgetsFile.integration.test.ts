import { given, then, useBeforeAll, useThen, when } from 'test-fns';

import { genSampleRepoWithMechs } from '@src/.test/assets/genSampleRepoWithMechs';

import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { asMechCachePath } from './asMechCachePath';
import { setMechBudgetsFile } from './setMechBudgetsFile';

type Repo = ReturnType<typeof genSampleRepoWithMechs>;

/** compile, and read what the gate would */
const getCompiled = async (repo: Repo) => {
  const { path, faults } = await setMechBudgetsFile({}, repo.context);
  const text = readFileSync(path, 'utf8');
  const lines = Array.from(text.trimEnd().split('\n'), (line) =>
    line.split('\t'),
  );
  const linesOf = (kind: string) => lines.filter(([word]) => word === kind);
  const keys = linesOf('key')[0]?.slice(1) ?? [];

  /** the limits of the first line for a mech on a trigg, less each key with none */
  const limitsOf = (mech: string, trigg = '*') => {
    const line = linesOf('per').find(
      (one) => one[1] === mech && one[2] === trigg,
    );
    if (!line) return null;
    return Object.fromEntries(
      keys.flatMap((key, i) => {
        const field = line[5 + i] ?? '-';
        return field === '-' ? [] : [[key, field]];
      }),
    );
  };
  return { text, faults, linesOf, limitsOf };
};

/** the same words on any box, at any hour, by any version */
const asWordsStable = (text: string): string =>
  text
    .replace(/^v\t1\t\S+$/m, 'v\t1\t<version>')
    .replace(/^tree\t[0-9a-f]{8}$/m, 'tree\t<tree8>')
    .replace(/rhachet-[0-9a-f]{8}/g, 'rhachet-<tree8>')
    .replace(/rhachet\/[0-9a-f]{8}/g, 'rhachet/<tree8>')
    .replace(/^src\t\d+\t(\d+)/gm, 'src\t<mtime>\t$1')
    .replace(/^dir\t\d+/gm, 'dir\t<mtime>');

const WAX = 'skill://repo=surfschool/role=surfer/skill=wax.board';
const TIDE = 'skill://repo=surfschool/role=surfer/skill=tide.guard';
const TESTDB = 'skill://repo=.this/role=any/skill=use.testdb';
const GUARD = [
  'triggs:',
  '  hook:',
  '    - source: hook://brain.onTool',
  '      filter: { what: Bash, when: before }',
  '      invoke: rhx tide.guard',
  '      budget: { time: { wall: PT2S } }',
];

describe('setMechBudgetsFile', () => {
  given('[case1] a repo where no one wrote a budget', () => {
    const repo = useBeforeAll(async () =>
      genSampleRepoWithMechs({ slug: 'budgets-none', files: {} }),
    );
    when('[t0] compiled', () => {
      const once = useThen('it is compiled', async () => getCompiled(repo));
      then('no line limits a mech, and there is no fault', () => {
        expect(once.faults).toEqual([]);
        for (const kind of ['per', 'sum', 'box', 'disk', 'forbid', 'fault'])
          expect(once.linesOf(kind)).toEqual([]);
        expect(asWordsStable(once.text)).toMatchSnapshot();
      });
      then('twice over, it is the same file', async () => {
        const twice = await getCompiled(repo);
        expect(twice.text).toEqual(once.text);
      });
    });
  });

  given('[case2] a budget at each layer, a keeper, a mod, and a ban', () => {
    const repo = useBeforeAll(async () =>
      genSampleRepoWithMechs({
        slug: 'budgets-all',
        files: {
          package: [
            'budget:',
            "  sum: { iron: { ram: { size: 'GiB 4' } } }",
            '  per: { default: { time: { wall: PT15S, cpu: PT5S } } }',
            "  iron: { ram: { size: 'GiB 2' } }",
            'skills:',
            '  wax.board:',
            '    budget:',
            '      time: { wall: PT90S }',
            "      iron: { cpu: { rate: 'CORE 0.5' }, disk: { size: 'MiB 64' } }",
            ...GUARD,
            '  cron:',
            '    - source: rhx get cron://PT1H --output echo',
            '      invoke: rhx wax.board --all',
          ],
          mod: ['skills:', '  wax.board: { budget: { time: { wall: PT3M } } }'],
          own: [
            'skills:',
            '  use.testdb:',
            '    keeper: { reason: tests share one postgres }',
            "    budget: { time: { wall: PT2M }, iron: { ram: { size: 'GiB 1' } } }",
          ],
          repo: [
            'budget:',
            "  sum: { iron: { ram: { size: 'GiB 8' } }, proc: { width: 'TASK 24' } }",
            '  time: { wall: PT2M }',
            'triggs:',
            '  hook:',
            '    - source: hook://brain.onTool',
            '      budget: { time: { wall: PT1S } }',
            '  cron:',
            '    - source: cron://PT1H',
            '      forbid: { reason: "this box\\tsleeps" }',
          ],
        },
      }),
    );
    const read = useBeforeAll(async () => getCompiled(repo));

    when('[t0] compiled', () => {
      then('there is no fault', () => expect(read.faults).toEqual([]));
      then('each key binds by its layer, and the file says which', () => {
        // the mod's 3 minutes, over its package's 90 s, limited by the repo's 2 minutes
        expect(read.limitsOf(WAX)).toEqual({
          'time.wall': '120000:repo.per.maximum',
          'time.cpu': '5000:role.per.default',
          'iron.cpu.rate': '500:skill',
          'iron.ram.size': `${2 * 1024 ** 3}:role.per.maximum`,
          'iron.disk.size': `${64 * 1024 ** 2}:skill`,
        });
      });
      then('a trigg that the repo limits has its own limits', () => {
        expect(read.limitsOf(TIDE, 'hook://brain.onTool')).toMatchObject({
          'time.wall': '1000:repo.trigg',
          'time.cpu': '5000:role.per.default',
        });
      });
      then(
        'no trigg on a forbidden trigg is in it, and its reason is one field',
        () => {
          expect(read.limitsOf(WAX, 'cron://PT1H')).toBeNull();
          expect(read.linesOf('forbid')).toEqual([
            ['forbid', 'cron://PT1H', 'this box\\tsleeps'],
          ]);
        },
      );
      then('the keeper has a box, and its invocations their own line', () => {
        expect(read.linesOf('box')).toHaveLength(1);
        expect(read.linesOf('box')[0]?.[1]).toEqual(TESTDB);
        expect(read.limitsOf(TESTDB)).toMatchObject({
          'time.wall': '120000:skill',
        });
      });
      then('the whole file reads as contract 7 says', () => {
        expect(asWordsStable(read.text)).toMatchSnapshot();
      });
    });
  });

  given('[case3] a file that was whole, and then has a slip', () => {
    const files = {
      package: [
        'budget: { per: { default: { time: { wall: PT15S } } } }',
        ...GUARD,
      ],
      own: ['skills:', '  say.hello: { budget: { time: { wall: PT7S } } }'],
      repo: ['budget: { time: { wall: PT1M } }'],
    };
    const HELLO = 'skill://repo=.this/role=any/skill=say.hello';
    const genRepo = async () => {
      const repo = genSampleRepoWithMechs({ slug: 'budgets-slip', files });
      const before = await getCompiled(repo);
      expect(before.faults).toEqual([]);
      return { repo, before };
    };

    when("[t0] one role's file won't parse", () => {
      then(
        'its last good lines stay, and each other role is anew',
        async () => {
          const { repo, before } = await genRepo();
          repo.put('package', ['budget: { per: [ {']);
          repo.put('own', [
            'skills:',
            '  say.hello: { budget: { time: { wall: PT8S } } }',
          ]);
          const after = await getCompiled(repo);
          expect(after.faults).toMatchObject([{ answer: 'unread', line: 2 }]);
          expect(after.limitsOf(TIDE, 'hook://brain.onTool')).toEqual(
            before.limitsOf(TIDE, 'hook://brain.onTool'),
          );
          expect(after.limitsOf(HELLO)).toEqual({ 'time.wall': '8000:skill' });

          // and once more, with the slip still there
          const again = await getCompiled(repo);
          expect(again.linesOf('per')).toEqual(after.linesOf('per'));
        },
      );
      then('well again, it has its new lines alone', async () => {
        const { repo } = await genRepo();
        repo.put('package', ['budget: { per: [ {']);
        await getCompiled(repo);
        repo.put('package', ['budget: { time: { wall: PT3S } }']);
        const after = await getCompiled(repo);
        expect(after.faults).toEqual([]);
        expect(after.limitsOf(TIDE, 'hook://brain.onTool')).toBeNull();
        expect(after.limitsOf('repo=surfschool/role=surfer/*')).toEqual({
          'time.wall': '3000:role.per.maximum',
        });
      });
    });

    when("[t1] a guard's call is edited to a skill that isn't there", () => {
      then(
        'the trigg before it still has its line, and the slip is told',
        async () => {
          const { repo, before } = await genRepo();
          repo.put(
            'package',
            Array.from(files.package, (line) =>
              line.replace('rhx tide.guard', 'rhx tide.gaurd'),
            ),
          );
          const after = await getCompiled(repo);
          expect(after.linesOf('per')).toEqual(before.linesOf('per'));
          expect(after.faults).toHaveLength(1);
          expect(after.faults[0]?.answer).toEqual('skipped');
          expect(after.faults[0]?.what).toContain("did you mean 'tide.guard'?");
          expect(after.faults[0]?.binds).toContain('what it last had');
        },
      );
    });

    when("[t2] the repo's own file is cut short", () => {
      then('each limit is as it was', async () => {
        const { repo, before } = await genRepo();
        repo.put('repo', ['budget: { time: {']);
        const after = await getCompiled(repo);
        expect(after.linesOf('per')).toEqual(before.linesOf('per'));
        expect(after.faults).toMatchObject([
          { answer: 'unread', file: '.agent/budget.mech.yml' },
        ]);
      });
    });

    when('[t3] a value alone is wrong', () => {
      then(
        'that value has no limit, and it is not as it last was',
        async () => {
          const { repo } = await genRepo();
          repo.put('own', [
            'skills:',
            '  say.hello: { budget: { time: { wall: 7 } } }',
          ]);
          const after = await getCompiled(repo);
          expect(after.faults).toHaveLength(1);

          // with no value of its own it has no line of its own: the repo's binds
          expect(after.limitsOf(HELLO)).toBeNull();
          expect(after.limitsOf('*')).toEqual({
            'time.wall': '60000:repo.per.maximum',
          });
        },
      );
    });

    when('[t4] the last words are gone too', () => {
      then('the role has the budget of the repo, and no throw', async () => {
        const { repo } = await genRepo();
        const { gitroot } = repo;
        repo.put('package', ['budget: { per: [ {']);
        rmSync(asMechCachePath({ gitroot, of: 'manifests' }));
        const gone = await getCompiled(repo);
        expect(gone.limitsOf(TIDE, 'hook://brain.onTool')).toBeNull();
        expect(gone.limitsOf('*')).toEqual({
          'time.wall': '60000:repo.per.maximum',
        });
        expect(gone.faults[0]?.binds).toEqual(
          'its skills have the budget of this repo alone, and no trigg of it is installed',
        );
        writeFileSync(asMechCachePath({ gitroot, of: 'manifests' }), '{"a');
        const cut = await getCompiled(repo);
        expect(cut.linesOf('per')).toEqual(gone.linesOf('per'));
      });
    });

    when('[t5] the file is taken away', () => {
      then('all that it said is gone with it', async () => {
        const { repo } = await genRepo();
        repo.put('own', null);
        const after = await getCompiled(repo);
        expect(after.faults).toEqual([]);
        expect(after.limitsOf(HELLO)).toBeNull();
      });
    });
  });

  given("[case4] a repo's disk sum, and one role with a disk key", () => {
    const SUM = ["budget: { sum: { iron: { disk: { size: 'GiB 1' } } } }"];
    const DISK = [
      "skills: { wax.board: { budget: { iron: { disk: { size: 'MiB 9' } } } } }",
    ];

    when('[t0] that role then has a slip', () => {
      then(
        'the sum still limits it, and the slip is the only fault',
        async () => {
          const repo = genSampleRepoWithMechs({
            slug: 'budgets-disk',
            files: { package: DISK, repo: SUM },
          });
          expect((await getCompiled(repo)).faults).toEqual([]);
          repo.put('package', ['skills: [ {']);
          const after = await getCompiled(repo);
          expect(after.faults).toHaveLength(1);
          expect(after.faults[0]?.answer).toEqual('unread');
          expect(after.linesOf('disk')).toEqual([
            [
              'disk',
              'repo=surfschool/role=surfer',
              '.agent/.cache/repo=surfschool/role=surfer/skill=wax.board',
            ],
          ]);
        },
      );
    });

    when('[t1] no skill has one', () => {
      then('the sum limits none, and its author is told', async () => {
        const repo = genSampleRepoWithMechs({
          slug: 'budgets-disk-none',
          files: { repo: SUM },
        });
        const { faults } = await getCompiled(repo);
        expect(faults).toMatchObject([
          { answer: 'ignored', file: '.agent/budget.mech.yml', line: 1 },
        ]);
      });
    });
  });

  given("[case5] an `actors.yml` that won't parse", () => {
    when('[t0] compiled', () => {
      then(
        'each budget is written, and the fault is among the rest',
        async () => {
          const repo = genSampleRepoWithMechs({
            slug: 'budgets-actors',
            files: {
              package: ['budget: { time: { wall: PT3S } }'],
              actors: ['ambient: [ {'],
            },
          });
          const read = await getCompiled(repo);
          expect(read.faults).toMatchObject([
            { answer: 'unread', file: '.agent/actors.yml' },
          ]);
          expect(read.linesOf('fault')).toHaveLength(1);
          expect(read.limitsOf('repo=surfschool/role=surfer/*')).toEqual({
            'time.wall': '3000:role.per.maximum',
          });
        },
      );
    });
  });
});
