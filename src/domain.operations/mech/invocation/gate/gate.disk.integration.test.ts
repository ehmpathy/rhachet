import { toMilliseconds } from 'iso-time';
import { given, then, useBeforeAll, when } from 'test-fns';

import {
  genSampleMechGate,
  HELLO,
  type SAMPLE_MECH_FILES_ASK,
  WAX,
} from '@src/.test/infra/genSampleMechGate';
import { getUntilSo } from '@src/.test/infra/getUntilSo';

import { spawn, spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

type Gate = Awaited<ReturnType<typeof genSampleMechGate>>;

jest.setTimeout(60_000);

const MIB = 1024 * 1024;

/** the other skill of the repo's own role */
const TESTDB = 'skill://repo=.this/role=any/skill=use.testdb';

/** how much, in bytes, that a record says */
const countOf = (quant: string | null | undefined): number =>
  Number(quant?.split(' ')[1]);

const useGateWith = (slug: string, files: SAMPLE_MECH_FILES_ASK): Gate => {
  const gate = useBeforeAll(() => genSampleMechGate({ slug, files }));
  afterAll(() => gate.teardown());
  return gate;
};

/** a role file that gives `say.hello` a disk budget of its own */
const withDisk = (disk: string, others: string[] = []): string[] => [
  ...others,
  `skills: { say.hello: { budget: { iron: { disk: ${disk} } } } }`,
];

/** a role file of the package, whose one skill has a disk budget too */
const PACKAGE_WITH_DISK = [
  "skills: { wax.board: { budget: { iron: { disk: { size: 'MiB 64' } } } } }",
];

/** the one dir that `say.hello` may write in */
const dirOf = (gate: Gate, whose: 'own' | 'wax' = 'own'): string =>
  join(
    gate.repo.gitroot,
    '.agent/.cache',
    whose === 'own'
      ? 'repo=.this/role=any/skill=say.hello'
      : 'repo=surfschool/role=surfer/skill=wax.board',
  );

/** all bytes of the plain files in a dir */
const bytesIn = (dir: string): number =>
  readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile())
    .reduce(
      (sum, entry) => sum + statSync(join(entry.parentPath, entry.name)).size,
      0,
    );

const isLocked = (path: string): boolean =>
  spawnSync('flock', ['--nonblock', path, 'true']).status !== 0;

const clear = (dir: string): void =>
  rmSync(dir, { recursive: true, force: true });

/** write that many MiB, by 64 KiB at once */
const fill = (input: { name: string; mib: number }): string =>
  `dd if=/dev/zero of="$RHACHET_MECH_DIR/${input.name}" bs=64k count=${input.mib * 16} status=none`;

const fullOf = (whose: string) => ({
  exit: 201,
  verdicts: ['began', `cancelled ${whose}`],
});

const ENDED = { exit: 0, verdicts: ['began', 'ended'] };

describe('mech.gate, a disk budget', () => {
  given('[case1] a skill with a size of 5 MiB', () => {
    const gate = useGateWith('disk-size', {
      own: withDisk("{ size: 'MiB 5' }"),
    });

    when('[t0] it writes within it', () => {
      then('it runs, and its record says how much', async () => {
        expect(
          await gate.invoke({ does: fill({ name: 'a', mib: 3 }) }),
        ).toMatchObject(ENDED);
        expect(bytesIn(dirOf(gate))).toEqual(3 * MIB);
        const [record] = gate.getAllRecords();
        const size = countOf(record?.report?.used.iron.disk?.size);
        expect(size).toBeGreaterThanOrEqual(3 * MIB);
        expect(size).toBeLessThan(3 * MIB + 65536);
        expect(record?.report?.unkept).toEqual([]);
      });
    });
    when('[t1] it writes past it', () => {
      then('it is ended at that write, and no more is there', async () => {
        clear(dirOf(gate));
        const said = await gate.invoke({
          does: `${fill({ name: 'a', mib: 9 })}; echo on`,
        });
        expect(said).toMatchObject({
          ...fullOf('iron.disk.size'),
          stdout: '',
        });
        expect(bytesIn(dirOf(gate))).toBeLessThanOrEqual(5 * MIB);
        expect(bytesIn(dirOf(gate))).toBeGreaterThan(4 * MIB);
      });
    });
    when('[t2] what is there already leaves no room', () => {
      then(
        'its first write ends it; one that clears it first runs',
        async () => {
          expect(
            await gate.invoke({ does: fill({ name: 'b', mib: 1 }) }),
          ).toMatchObject(fullOf('iron.disk.size'));
          expect(
            await gate.invoke({
              does: `rm "$RHACHET_MECH_DIR"/*; ${fill({ name: 'b', mib: 4 })}`,
            }),
          ).toMatchObject(ENDED);
        },
      );
    });
    when('[t3] it writes in place, and makes copies, with no room left', () => {
      then('what adds no byte goes on', async () => {
        clear(dirOf(gate));
        const said = await gate.invoke({
          does: `cd "$RHACHET_MECH_DIR"; ${fill({ name: 'a', mib: 4 })};
for time in 1 2 3; do dd if=/dev/zero of=a bs=64k count=64 conv=notrunc status=none; done;
head -c 384K a > b; cp b c && echo copied`,
        });
        expect(said).toMatchObject({ ...ENDED, stdout: 'copied\n' });
      });
    });
    when('[t4] it writes outside its dir', () => {
      then('that is denied, and it goes on', async () => {
        const outside = join(gate.repo.gitroot, 'outside');
        const said = await gate.invoke({
          does: `echo a > '${outside}'; echo "it said $?"; echo b > /dev/null && echo null`,
        });
        expect(said).toMatchObject({ ...ENDED, stdout: 'it said 1\nnull\n' });
        expect(said.err).toContain('Permission denied');
        expect(existsSync(outside)).toEqual(false);
      });
    });
    when('[t5] it asks for a temp dir', () => {
      then('that is in its own dir, and gone once it is over', async () => {
        clear(dirOf(gate));
        const said = await gate.invoke({
          does: 'at="$(mktemp)"; echo a > "$at" && echo "$at"; cat <<< here',
        });
        expect(said).toMatchObject(ENDED);
        const [at = '', here] = said.stdout.split('\n');
        expect(at.startsWith(`${dirOf(gate)}/.temp/`)).toEqual(true);
        expect(here).toEqual('here');
        expect(readdirSync(join(dirOf(gate), '.temp'))).toEqual([]);
      });
    });
    when('[t6] two of it write at once', () => {
      then('both are by one count, and only one has room', async () => {
        clear(dirOf(gate));
        const both = await Promise.all(
          ['a', 'b'].flatMap((name) => [
            gate.invoke({ does: `${fill({ name, mib: 3 })}; sleep 0.3` }),
          ]),
        );
        const words = both.flatMap((said) => said.verdicts.slice(1));
        expect(words).toContain('cancelled iron.disk.size');
        expect(bytesIn(dirOf(gate))).toBeLessThanOrEqual(5 * MIB);
      });
    });
    when('[t7] eight programs of it write at once', () => {
      then('no more than one write of each is past it', async () => {
        clear(dirOf(gate));
        const each = Array.from(
          { length: 8 },
          (_, at) => `${fill({ name: `of-${at}`, mib: 2 })} &`,
        );
        const said = await gate.invoke({ does: `${each.join(' ')} wait` });
        expect(said).toMatchObject(fullOf('iron.disk.size'));
        expect(bytesIn(dirOf(gate))).toBeLessThanOrEqual(5 * MIB + 8 * 65536);
      });
    });
    when('[t8] a file that it deleted is open still', () => {
      then('its bytes count', async () => {
        clear(dirOf(gate));
        const said = await gate.invoke({
          does: `cd "$RHACHET_MECH_DIR"; exec 7> a; rm a;
dd if=/dev/zero bs=64k count=64 status=none >&7; ${fill({ name: 'b', mib: 3 })}`,
        });
        expect(said).toMatchObject(fullOf('iron.disk.size'));
      });
    });

    // the kernel has many calls that make a file larger, and each is one that the fence must know of
    const LARGE = '"$RHACHET_MECH_DIR/large"';
    const WAYS = [
      { by: 'a copy', does: `head -c 8M /dev/zero | cp /dev/stdin ${LARGE}` },
      { by: 'a copy of a file', does: `cp "$PWD/source" ${LARGE}` },
      { by: 'a file with a hole', does: `truncate -s 8M ${LARGE}` },
      { by: 'room set aside', does: `fallocate -l 8M ${LARGE}` },
      {
        by: 'many small files',
        does: `for at in {1..80}; do head -c 100K /dev/zero > "$RHACHET_MECH_DIR/$at"; done`,
      },
      {
        by: 'node',
        does: `'${process.execPath}' -e 'fs.writeFileSync(process.argv[1], Buffer.alloc(8 << 20))' ${LARGE}`,
      },
      {
        by: 'a child in a session of its own',
        does: `setsid dd if=/dev/zero of=${LARGE} bs=64k count=128 status=none & wait`,
      },
    ];
    WAYS.forEach((way, index) =>
      when(`[t${9 + index}] it writes past it by ${way.by}`, () => {
        then('it is ended too, and no more is there', async () => {
          clear(dirOf(gate));
          writeFileSync(
            join(gate.repo.gitroot, 'source'),
            Buffer.alloc(8 * MIB),
          );
          const said = await gate.invoke({
            does: `cd '${gate.repo.gitroot}'; ${way.does}; sleep 1; echo on`,
          });
          expect(said).toMatchObject({
            ...fullOf('iron.disk.size'),
            stdout: '',
          });
          expect(bytesIn(dirOf(gate))).toBeLessThanOrEqual(5 * MIB);
        });
      }),
    );
    when(
      `[t${9 + WAYS.length}] an everyday skill's tools write within it`,
      () => {
        then('each goes on as it would with no budget', async () => {
          clear(dirOf(gate));
          const said = await gate.invoke({
            does: `cd "$RHACHET_MECH_DIR" && git init -q . && echo calm > sea && git add sea &&
git -c user.name=surfer -c user.email=surfer@example.com commit -q -m one &&
sed -i s/calm/rough/ sea && git diff --stat | tail -n 1 && cat sea`,
          });
          expect(said).toMatchObject({
            ...ENDED,
            stdout: ' 1 file changed, 1 insertion(+), 1 deletion(-)\nrough\n',
          });
        });
      },
    );
  });

  given('[case2] a skill that may write naught', () => {
    const gate = useGateWith('disk-naught', {
      own: withDisk("{ size: 'B 0' }"),
    });

    when('[t0] it prints a lot, to a pipe and to a file it was handed', () => {
      then('its words are whole', async () => {
        const said = await gate.invoke({
          does: 'head -c 1M /dev/zero | tr "\\0" x',
        });
        expect(said).toMatchObject(ENDED);
        expect(said.stdout.length).toEqual(MIB);

        const out = join(gate.repo.gitroot, 'out.txt');
        const toFile = await gate.invoke({
          through: ['bash', '-c', `exec "$0" "$@" > '${out}'`],
          does: 'head -c 1M /dev/zero | tr "\\0" x',
        });
        expect(toFile).toMatchObject(ENDED);
        expect(statSync(out).size).toEqual(MIB);
      });
    });
    when('[t1] it writes a byte in its dir', () => {
      then('it is ended', async () => {
        expect(
          await gate.invoke({ does: 'echo a > "$RHACHET_MECH_DIR/a"' }),
        ).toMatchObject(fullOf('iron.disk.size'));
      });
    });
    when(
      '[t2] as a hook, its shell is slow to open the file for its words',
      () => {
        then('what it says there is no write of its own', async () => {
          const out = join(gate.repo.gitroot, 'slow.txt');
          const hook = gate.joinHook({
            first: `sleep 0.5; exec > '${out}'`,
            does: 'echo no swim today; exit 2',
          });
          expect((await hook.said).verdicts).toEqual(['began', 'ended']);
          expect(await hook.shellOver).toEqual({ exit: 2, signal: null });
          expect(readFileSync(out, 'utf8')).toEqual('no swim today\n');
        });
      },
    );
  });

  given('[case3] a skill with a rate alone', () => {
    const gate = useGateWith('disk-rate', {
      own: withDisk("{ rate: 'MiB/s 10' }"),
    });

    when('[t0] it writes 8 MiB', () => {
      then('it is slowed, never ended, and its record says so', async () => {
        const said = await gate.invoke({ does: fill({ name: 'a', mib: 8 }) });
        expect(said).toMatchObject(ENDED);
        expect(toMilliseconds(said.wall)).toBeGreaterThan(700);
        expect(toMilliseconds(said.wall)).toBeLessThan(3000);
        const [record] = gate.getAllRecords();
        const slowed = record?.report?.slowed.byBudget['iron.disk.rate'];
        expect(slowed).toMatch(/^PT0\.[5-8]/);
        const rate = countOf(record?.report?.used.iron.disk?.rate);
        expect(rate).toBeGreaterThan(5 * MIB);
        expect(rate).toBeLessThan(11 * MIB);
      });
    });
    when('[t1] it writes outside its dir', () => {
      then('that is denied too', async () => {
        const said = await gate.invoke({
          does: `echo a > '${gate.repo.gitroot}/outside' || echo denied`,
        });
        expect(said.stdout).toEqual('denied\n');
      });
    });
  });

  given('[case8] a wall that runs out as a write waits', () => {
    const budgetWith = (disk: string): string[] => [
      `skills: { say.hello: { budget: { time: { wall: PT0.3S }, iron: { disk: ${disk} } } } }`,
    ];
    const gate = useGateWith('disk-wall', {
      own: budgetWith("{ rate: 'MiB/s 5' }"),
    });

    when('[t0] it waits for its rate', () => {
      then('it is ended at that wall', async () => {
        const said = await gate.invoke({ does: fill({ name: 'a', mib: 64 }) });
        expect(said).toMatchObject(fullOf('time.wall'));
        expect(toMilliseconds(said.wall)).toBeLessThan(1500);
      });
    });
    when('[t1] it waits for a scan that takes long', () => {
      then('it is ended at that wall too, and so is the scan', async () => {
        gate.repo.put('own', budgetWith("{ size: 'MiB 1' }"));
        await gate.compile();
        const counts = join(gate.runtimeOfTree, 'disk');
        const [name = ''] = readdirSync(counts).filter((one) =>
          one.includes('say.hello'),
        );

        // a scan is one at a time, so while this test has its lock, none goes on
        const lock = spawn('flock', [join(counts, name), 'sleep', '5'], {
          stdio: 'ignore',
          detached: true,
        });
        try {
          await getUntilSo(() => isLocked(join(counts, name)));
          const said = await gate.invoke({ does: fill({ name: 'b', mib: 2 }) });
          expect(said).toMatchObject(fullOf('time.wall'));
          expect(toMilliseconds(said.wall)).toBeLessThan(1500);
        } finally {
          if (lock.pid) process.kill(-lock.pid, 'SIGKILL');
        }
      });
    });
  });

  given("[case4] a role's sum, and a repo's", () => {
    // two skills with a disk budget, and a sum over both
    const withSum = (size: string): string[] => [
      `budget: { sum: { iron: { disk: { size: '${size}' } } } }`,
      'skills:',
      `  say.hello: { budget: { iron: { disk: { size: '${size}' } } } }`,
      `  use.testdb: { budget: { iron: { disk: { size: '${size}' } } } }`,
    ];
    const gate = useGateWith('disk-sum', {
      own: withSum('MiB 4'),
      package: PACKAGE_WITH_DISK,
      repo: ["budget: { sum: { iron: { disk: { size: 'MiB 8' } } } }"],
    });

    when('[t0] one fills the sum of its role, most of it by itself', () => {
      then('it is ended, and named as who filled it', async () => {
        expect(
          await gate.invoke({
            skill: TESTDB,
            does: fill({ name: 'a', mib: 1 }),
          }),
        ).toMatchObject(ENDED);
        expect(
          await gate.invoke({ does: fill({ name: 'a', mib: 4 }) }),
        ).toMatchObject(fullOf('role-spent self'));
      });
    });
    when('[t1] others come to a full sum', () => {
      then('each is ended at its first write, and none is blamed', async () => {
        for (const name of ['b', 'c', 'd'])
          expect(
            await gate.invoke({ skill: TESTDB, does: fill({ name, mib: 1 }) }),
          ).toMatchObject(fullOf('role-spent peers'));
      });
    });
    when('[t2] a skill of another role fills the rest', () => {
      then("it is ended by the repo's", async () => {
        clear(dirOf(gate));
        expect(
          await gate.invoke({ skill: WAX, does: fill({ name: 'a', mib: 8 }) }),
        ).toMatchObject(fullOf('repo-spent self'));
        expect(bytesIn(dirOf(gate, 'wax'))).toBeLessThanOrEqual(7 * MIB);
      });
    });
    when('[t3] a sum is lowered as one is at work', () => {
      then("a peer's start binds it too", async () => {
        clear(dirOf(gate));
        clear(dirOf(gate, 'wax'));
        const { said } = gate.start({
          does: `${fill({ name: 'a', mib: 1 })}; echo > "$RHACHET_MECH_DIR/there"; sleep 1.5; ${fill({ name: 'b', mib: 2 })}`,
        });
        await getUntilSo(() => existsSync(join(dirOf(gate), 'there')));
        gate.repo.put('own', withSum('MiB 2'));
        await gate.compile();
        await gate.invoke({ does: 'exit 0' });
        expect((await said).verdicts[1]).toMatch(/^cancelled role-spent/);
      });
    });
  });

  given('[case5] a skill with no disk budget, below a sum of disk', () => {
    const gate = useGateWith('disk-none', {
      own: ["budget: { sum: { iron: { disk: { size: 'MiB 1' } } } }"],
      package: PACKAGE_WITH_DISK,
    });

    when('[t0] it writes', () => {
      then('it writes where it likes, and as much', async () => {
        const said = await gate.invoke({
          skill: HELLO,
          does: `${fill({ name: 'a', mib: 3 })}; echo a > '${gate.repo.gitroot}/outside'`,
        });
        expect(said).toMatchObject(ENDED);
      });
    });
  });

  given('[case6] a skill that gains a disk budget', () => {
    const gate = useGateWith('disk-late', {});

    when('[t0] its dir has 3 MiB already', () => {
      then('they count before its first write, never before it', async () => {
        await gate.invoke({ does: fill({ name: 'a', mib: 3 }) });
        gate.repo.put('own', withDisk("{ size: 'MiB 4' }"));
        await gate.compile();

        // one that only reads leaves the count owed
        expect(await gate.invoke({ does: 'exit 0' })).toMatchObject(ENDED);
        expect(
          await gate.invoke({ does: fill({ name: 'b', mib: 2 }) }),
        ).toMatchObject(fullOf('iron.disk.size'));
        expect(bytesIn(dirOf(gate))).toBeLessThanOrEqual(4 * MIB);
      });
    });
  });

  given('[case7] what a newer rhachet left, and what a box can not do', () => {
    const gate = useGateWith('disk-others', {
      own: withDisk("{ size: 'MiB 2' }"),
    });
    const countsOf = (): string => join(gate.runtimeOfTree, 'disk');

    when('[t0] a count has one field more', () => {
      then('it is read, and that field is left as it was', async () => {
        await gate.invoke({ does: fill({ name: 'a', mib: 1 }) });
        const [name = ''] = readdirSync(countsOf()).filter((one) =>
          one.includes('say.hello'),
        );
        const path = join(countsOf(), name);
        const before = readFileSync(path);
        const more = Buffer.alloc(8, 7);
        writeFileSync(path, Buffer.concat([before, more]));
        expect(
          await gate.invoke({ does: fill({ name: 'b', mib: 3 }) }),
        ).toMatchObject(fullOf('iron.disk.size'));
        expect(readFileSync(path).subarray(-8)).toEqual(more);
      });
    });
    when('[t1] the kernel keeps no fence', () => {
      then('it runs with none, and that is named', async () => {
        const known = join(gate.runtimeOfTree, '..', 'disk');
        expect(readFileSync(known, 'utf8')).toEqual('kept\n');
        mkdirSync(join(known, '..'), { recursive: true });
        writeFileSync(known, 'unkept\n');

        // a settler tells of it, and writes its record too
        gate.setPeerReal();
        const before = gate.getAllRecords().length;
        expect(
          await gate.invoke({ does: fill({ name: 'c', mib: 3 }) }),
        ).toMatchObject(ENDED);
        expect(gate.getAllRecords()[before]?.report?.unkept).toEqual([
          'iron.disk.size',
        ]);
      });
    });
  });
});
