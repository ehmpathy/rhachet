import { given, then, useBeforeAll, when } from 'test-fns';

import {
  genSampleMechGate,
  HELLO,
  type SAMPLE_MECH_FILES_ASK,
  WAX,
} from '@src/.test/infra/genSampleMechGate';
import { getUntilSo } from '@src/.test/infra/getUntilSo';

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

type Gate = Awaited<ReturnType<typeof genSampleMechGate>>;

const MIB = 1024 * 1024;

const useGateWith = (slug: string, files: SAMPLE_MECH_FILES_ASK): Gate => {
  const gate = useBeforeAll(() => genSampleMechGate({ slug, files }));
  afterAll(() => gate.teardown());
  return gate;
};

const sumOfRole = (budget: string): string[] => [
  `budget: { sum: ${budget} }`,
  'skills: { say.hello: {} }',
];

/** a file of the role's node, or of the worktree's */
const readOf = (gate: Gate, whose: 'role' | 'repo', file: string): string =>
  readFileSync(
    join(gate.nodes, whose === 'role' ? '.this.any' : '.', file),
    'utf8',
  ).trim();

/** as many MiB of ram as that, had for as long as it says */
const hog = (mib: number, seconds: number): string =>
  `{ head -c ${mib}M /dev/zero; sleep ${seconds}; } | tail -c ${mib}M > /dev/null`;

describe("mech.gate, a role's sum and a repo's", () => {
  given('[case1] a role that has a sum of ram and of cores', () => {
    const gate = useGateWith('sums-role', {
      own: sumOfRole(
        "{ iron: { ram: { size: 'MiB 64' }, cpu: { rate: 'CORE 1.5' } } }",
      ),
    });

    when('[t0] one of it starts', () => {
      then('the kernel has both limits', async () => {
        expect((await gate.invoke({ does: 'exit 0' })).verdicts).toEqual([
          'began',
          'ended',
        ]);
        expect(readOf(gate, 'role', 'memory.max')).toEqual(String(64 * MIB));
        expect(readOf(gate, 'role', 'memory.swap.max')).toEqual('0');
        expect(readOf(gate, 'role', 'cpu.max')).toEqual('150000 100000');
        expect(readOf(gate, 'repo', 'memory.max')).toEqual('max');
      });
    });
    when('[t1] one alone uses it all', () => {
      then('it is ended, and named as who used it', async () => {
        const said = await gate.invoke({ does: hog(200, 0) });
        expect(said).toMatchObject({
          exit: 201,
          verdicts: ['began', 'cancelled role-spent self'],
        });
      });
    });
    when('[t2] a skill of another role that it calls uses it all', () => {
      then("it is in its invoker's sum", async () => {
        const nested = `'${gate.gate}' start --tree '${gate.repo.gitroot}' --skill '${WAX}' --trigg call --invoke - --words -- bash -c '${hog(200, 0)}' 2>&1`;
        const said = await gate.invoke({ does: nested });
        expect(said.stdout).toContain('cancelled role-spent self');
        expect(said.verdicts).toEqual(['began', 'ended']);
      });
    });
  });

  given('[case2] a role whose sum its peers have used up', () => {
    const gate = useGateWith('sums-peers', {
      own: sumOfRole("{ iron: { ram: { size: 'MiB 96' } } }"),
    });

    when('[t0] small ones fill it together', () => {
      then('one is ended by it, and is not blamed', async () => {
        const all = await Promise.all(
          Array.from({ length: 5 }, () => gate.invoke({ does: hog(30, 1) })),
        );
        const words = all.flatMap((said) => said.verdicts.slice(1));
        expect(words).toContain('cancelled role-spent peers');
        expect(words).not.toContain('cancelled role-spent self');
      });
    });
  });

  given('[case3] a sum that changes with some alive in it', () => {
    const gate = useGateWith('sums-late', {});

    when('[t0] it is set below what they use', () => {
      then('the next start binds them all, and waits on none', async () => {
        const all = Array.from({ length: 4 }, () =>
          gate.start({ does: hog(40, 30) }),
        );
        await getUntilSo(
          () => Number(readOf(gate, 'role', 'memory.current')) > 150 * MIB,
        );
        gate.repo.put(
          'own',
          sumOfRole("{ iron: { ram: { size: 'MiB 64' } } }"),
        );
        await gate.compile();
        const said = await gate.invoke({ does: 'echo in' });
        expect(readOf(gate, 'role', 'memory.max')).toEqual(String(64 * MIB));
        expect(Number(readOf(gate, 'role', 'memory.current'))).toBeLessThan(
          65 * MIB,
        );
        expect(said.verdicts[0]).toEqual('began');
        for (const pid of gate.getAllPids()) process.kill(pid, 'SIGKILL');
        for (const one of all) await one.said;
      });
    });
    when('[t1] it is taken out', () => {
      then('the next start lifts it', async () => {
        gate.repo.put('own', null);
        await gate.compile();
        await gate.invoke({ does: 'exit 0' });
        expect(readOf(gate, 'role', 'memory.max')).toEqual('max');
        expect(readOf(gate, 'role', 'memory.swap.max')).toEqual('max');
      });
    });
  });

  given('[case4] a repo that has a sum', () => {
    const gate = useGateWith('sums-repo', {
      repo: ["budget: { sum: { iron: { ram: { size: 'MiB 64' } } } }"],
    });

    when('[t0] one of any role uses it all', () => {
      then('it is ended by that one', async () => {
        for (const skill of [HELLO, WAX])
          expect(
            (await gate.invoke({ skill, does: hog(200, 0) })).verdicts,
          ).toEqual(['began', 'cancelled repo-spent self']);
        expect(readOf(gate, 'repo', 'memory.max')).toEqual(String(64 * MIB));
        expect(readOf(gate, 'role', 'memory.max')).toEqual('max');
      });
    });
  });
});
