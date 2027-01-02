import { ConstraintError } from 'helpful-errors';
import { now } from 'iso-time';
import { given, then, useBeforeAll, when } from 'test-fns';

import { genSampleMechGate, WAX } from '@src/.test/infra/genSampleMechGate';
import { TESTDB } from '@src/.test/infra/genSampleMechKeeperBox';
import { genSampleSystemdUser } from '@src/.test/infra/genSampleSystemdUser';
import { getUntilSo } from '@src/.test/infra/getUntilSo';
import { daoMechBudgetStrikes } from '@src/access/daos/daoMechBudgetStrikes';
import { daoMechNotice } from '@src/access/daos/daoMechNotice';
import { genContextMechKeeper } from '@src/domain.operations/mech/keepers/genContextMechKeeper';
import { setMechKeeperBoxShut } from '@src/domain.operations/mech/keepers/setMechKeeperBoxShut';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

type Gate = Awaited<ReturnType<typeof genSampleMechGate>>;

jest.setTimeout(120_000);

const HOOK = 'hook://brain.onStop';
const KEEPER = [
  'skills:',
  '  use.testdb:',
  '    keeper: { reason: tests in later turns share one postgres }',
  "    budget: { iron: { ram: { size: 'MiB 64' } }, proc: { depth: TASK 40 } }",
];

/** the real gate, the real peer, and this person's own systemd; or none of that last one */
const useGate = (slug: string, on: 'systemd' | 'no-systemd'): Gate => {
  const gate = useBeforeAll(async () => {
    const made = await genSampleMechGate({
      slug,
      files: { own: KEEPER },
      ...(on === 'systemd' ? { systemd: genSampleSystemdUser({ slug }) } : {}),
    });
    made.setPeerReal();
    return made;
  });
  afterAll(() => gate.teardown());
  return gate;
};

/** the node of its box */
const getBox = (gate: Gate): string => {
  const [role = ''] = readdirSync(gate.nodesOfSlices).filter((name) =>
    name.endsWith('.slice'),
  );
  const [box = ''] = readdirSync(join(gate.nodesOfSlices, role)).filter(
    (name) => name.endsWith('.slice'),
  );
  return join(gate.nodesOfSlices, role, box);
};
const readOf = (gate: Gate, file: string): string =>
  readFileSync(join(getBox(gate), file), 'utf8').trim();

/** what is up, by its command */
const getAllUp = (gate: Gate): string[] =>
  gate
    .getAllPids()
    .flatMap((pid) => {
      const text = getFileContentOrNull({ path: `/proc/${pid}/cmdline` });
      return text === null ? [] : [text.split('\0').join(' ').trim()];
    })
    .sort();

/** just these are up: a shell takes a moment to become its server */
const expectUp = async (gate: Gate, wanted: string[]): Promise<void> => {
  await getUntilSo(() => getAllUp(gate).join() === wanted.join()).catch(
    () => null,
  );
  expect(getAllUp(gate)).toEqual(wanted);
};

const strikesOf = (gate: Gate, trigg: string) =>
  daoMechBudgetStrikes.get({
    tree: gate.repo.gitroot,
    reach: { skill: TESTDB, trigg, clone: null },
  });
const noticesOf = (gate: Gate) =>
  daoMechNotice.get
    .all({ place: { tree: gate.repo.gitroot, runtime: gate.runtimeOfTree } })
    .flatMap(({ notice }) => [notice]);

/** how long a process was on a core, in ns, as the scheduler counts it */
const cpuOf = (pid: number | undefined): number =>
  Number(readFileSync(`/proc/${pid}/schedstat`, 'utf8').split(' ')[0]);

/** as many MiB of ram as that, at once */
const hog = (mib: number): string =>
  `head -c ${mib}M /dev/zero | tail -c ${mib}M > /dev/null`;

describe('mech.gate, a keeper', () => {
  given('[case1] a skill that leaves a server up', () => {
    const gate = useGate('keeper-up', 'systemd');

    when('[t0] it is called', () => {
      then('it returns, and the server is up in its box, limited', async () => {
        const said = await gate.invoke({
          skill: TESTDB,
          does: 'setsid sleep 301 > /dev/null & echo up',
        });
        expect(said).toMatchObject({
          exit: 0,
          stdout: 'up\n',
          verdicts: ['began', 'ended'],
        });
        expect(said.say).not.toContain('alive after it ended');
        await expectUp(gate, ['sleep 301']);
        expect(readOf(gate, 'memory.max')).toEqual(String(64 * 1024 * 1024));
        expect(readOf(gate, 'memory.swap.max')).toEqual('0');
        expect(gate.getAllFiles()).toEqual([]);
        // its role's sum is a slice here, and is named by its role all the same
        expect(gate.getAllRecords().at(-1)).toMatchObject({
          strike: null,
          outcome: { how: 'ended', exit: 0 },
          report: {
            around: { sums: { role: { of: '.this.any' }, repo: { of: '*' } } },
          },
        });
      });
    });
    when('[t1] it is called again', () => {
      then('the first server is there yet, beside the next', async () => {
        await gate.invoke({
          skill: TESTDB,
          does: 'setsid sleep 302 > /dev/null &',
        });
        await expectUp(gate, ['sleep 301', 'sleep 302']);
      });
    });
    when('[t2] it fails', () => {
      then('its invoker has its exit and its words', async () => {
        expect(
          await gate.invoke({
            skill: TESTDB,
            does: 'echo no such port >&2; exit 3',
          }),
        ).toMatchObject({ exit: 3, err: 'no such port\n' });
        await expectUp(gate, ['sleep 301', 'sleep 302']);
      });
    });
    when('[t3] a ctrl-c ends the call, and a closed terminal the next', () => {
      then('what it keeps up goes on', async () => {
        for (const { signal, exit, sleeps } of [
          { signal: 'SIGINT', exit: 130, sleeps: 303 },
          { signal: 'SIGHUP', exit: 129, sleeps: 304 },
        ] as const) {
          const up = join(gate.repo.gitroot, `at-work-${signal}`);
          const { gate: child, said } = gate.start({
            skill: TESTDB,
            does: `setsid sleep ${sleeps} > /dev/null & echo > '${up}'; sleep 60`,
          });
          await getUntilSo(() => existsSync(up));
          child.kill(signal);
          expect(await said).toMatchObject({
            exit,
            verdicts: ['began', 'cancelled interrupted'],
          });
        }
        await expectUp(gate, [
          'sleep 301',
          'sleep 302',
          'sleep 303',
          'sleep 304',
        ]);
        expect(strikesOf(gate, 'call')).toEqual([]);
      });
    });
    when('[t4] a skill of another role is called from inside it', () => {
      then('that one is beside the box, and none of it is kept', async () => {
        const at = join(gate.repo.gitroot, 'at');
        const nested = `'${gate.gate}' start --tree '${gate.repo.gitroot}' --skill '${WAX}' --trigg call --invoke - --words -- bash -c 'cat /proc/self/cgroup > ${at}' 2> /dev/null`;
        expect(
          (await gate.invoke({ skill: TESTDB, does: nested })).verdicts,
        ).toEqual(['began', 'ended']);
        expect(readFileSync(at, 'utf8')).toContain('.slice.calls/');
      });
    });
  });

  given('[case2] a keeper on a hook', () => {
    const gate = useGate('keeper-hook', 'systemd');

    when('[t0] its server has its stdout and stderr open still', () => {
      then('the hook is over, and has its own words', async () => {
        const { shellOver, said } = gate.joinHook({
          skill: TESTDB,
          flags: ['--plain'],
          does: 'setsid sleep 311 & echo up; exit 0',
        });
        expect(await shellOver).toMatchObject({ exit: 0 });
        expect(await said).toMatchObject({
          verdicts: ['began', 'ended'],
          gateExit: 0,
        });
        await expectUp(gate, ['sleep 311']);
      });
    });
    when('[t1] it is a guard, that a tool call waits on', () => {
      then('it keeps naught up, and leaves the box as it was', async () => {
        const { said } = gate.joinHook({
          skill: TESTDB,
          trigg: 'hook://brain.onTool?when=before',
          does: 'setsid sleep 312 > /dev/null 2>&1 & exit 0',
        });
        expect((await said).verdicts).toEqual(['began', 'ended']);
        await expectUp(gate, ['sleep 311']);
      });
    });
    when('[t2] its gate dies as it is at work', () => {
      then('its relay ends too, and its server goes on', async () => {
        const relaysOf = (): number =>
          readdirSync('/proc').filter(
            (pid) =>
              /^\d+$/.test(pid) &&
              getFileContentOrNull({ path: `/proc/${pid}/cmdline` })
                ?.split('\0')
                .join(' ')
                .includes(`mech relay --skill ${TESTDB}`) &&
              getFileContentOrNull({
                path: `/proc/${pid}/environ`,
              })?.includes(gate.home),
          ).length;
        const up = join(gate.repo.gitroot, 'at-work');
        const { gate: child, said } = gate.start({
          skill: TESTDB,
          does: `setsid sleep 313 > /dev/null & echo > '${up}'; sleep 0.5`,
        });
        await getUntilSo(() => existsSync(up));
        child.kill('SIGKILL');
        await said;
        await getUntilSo(() => relaysOf() === 0);
        await gate.invoke({ skill: WAX, does: 'exit 0' });
        expect(getAllUp(gate)).toContain('sleep 311');
      });
    });
  });

  given('[case3] what is in the box passes its ram', () => {
    const gate = useGate('keeper-ram', 'systemd');

    when('[t0] a call is at work there', () => {
      then('the call is ended unstruck, and the box struck', async () => {
        const said = await gate.invoke({ skill: TESTDB, does: hog(200) });
        expect(said).toMatchObject({
          exit: 201,
          verdicts: ['began', 'cancelled box-kill'],
        });
        expect(said.say).toContain('strike = none here');
        await getUntilSo(() => strikesOf(gate, 'call').length > 0);
        expect(strikesOf(gate, 'call')).toMatchObject([
          { kind: 'box', key: 'iron.ram.size' },
        ]);
        expect(gate.getAllRecords().at(-1)?.strike).toEqual(null);
      });
    });
  });

  // a box of its own: a leak within a minute of the last one there is a part of that one
  given('[case3b] a server passes the ram of its box by itself', () => {
    const gate = useGate('keeper-leak', 'systemd');

    when('[t0] a peer skill runs next', () => {
      then('the one who filled it is struck, and no other', async () => {
        const go = join(gate.repo.gitroot, 'go');
        const up = join(gate.repo.gitroot, 'up');

        // two servers, and the one that leaks is the first the kernel would end, its own shell among them
        const { said } = gate.joinHook({
          skill: TESTDB,
          trigg: HOOK,
          flags: ['--plain'],
          does: `setsid sleep 312 > /dev/null 2>&1 & setsid bash -c 'echo 1000 > /proc/self/oom_score_adj; echo > ${up}; until [ -e ${go} ]; do sleep 0.05; done; ${hog(200)}' > /dev/null 2>&1 &`,
        });
        expect((await said).verdicts).toEqual(['began', 'ended']);
        await getUntilSo(() => existsSync(up));
        expect(getAllUp(gate).join()).toContain('until');
        expect(
          await gate.invoke({ skill: WAX, does: `echo > '${go}'` }),
        ).toMatchObject({ exit: 0 });
        await expectUp(gate, ['sleep 312']);

        // one leak may cost more than one process, and is one breach all the same
        expect(readOf(gate, 'memory.events')).toMatch(/^oom_kill [1-9]/m);
        expect(await gate.invoke({ skill: WAX, does: 'exit 0' })).toMatchObject(
          { exit: 0, verdicts: ['began', 'ended'] },
        );
        await getUntilSo(() => strikesOf(gate, HOOK).length > 0);
        expect(strikesOf(gate, HOOK)).toHaveLength(1);
        expect(strikesOf(gate, 'call')).toEqual([]);
        expect(getAllUp(gate)).toContain('sleep 312');
      });
    });
  });

  given(
    '[case3c] a box that fills up with file cache, which is no breach',
    () => {
      const gate = useGate('keeper-cache', 'systemd');

      when('[t0] the kernel has given some back, and the call waits on', () => {
        then('its gate is asleep again', async () => {
          const up = join(gate.repo.gitroot, 'at-work');
          const big = join(gate.repo.gitroot, 'big');
          const { gate: child, said } = gate.start({
            skill: TESTDB,
            does: `truncate -s 96M '${big}'; cat '${big}' > /dev/null; rm '${big}'; echo > '${up}'; sleep 4`,
          });
          // a file with naught in it is all cache as it is read, and the disk has no part in how long that takes
          await getUntilSo(() => existsSync(up));
          const before = cpuOf(child.pid);
          await new Promise((done) => setTimeout(done, 2000));
          const used = cpuOf(child.pid) - before;
          expect(readOf(gate, 'memory.events')).toMatch(/^max [1-9]/m);
          expect(readOf(gate, 'memory.events')).toMatch(/^oom 0$/m);

          // one that left the box's file unread would be woken without end, and have a core to itself
          expect(used).toBeLessThan(20_000_000);
          expect((await said).verdicts).toEqual(['began', 'ended']);
        });
      });
    },
  );

  given('[case4] a fork that the box refuses', () => {
    const gate = useGate('keeper-depth', 'systemd');

    when('[t0] a call is at work there', () => {
      then('the call is ended unstruck, and the box struck', async () => {
        const said = await gate.invoke({
          skill: TESTDB,
          does: 'for n in {1..60}; do sleep 320 > /dev/null & done; wait',
        });
        expect(said).toMatchObject({
          exit: 201,
          verdicts: ['began', 'cancelled box-kill'],
        });
        await getUntilSo(() => strikesOf(gate, 'call').length > 0);
        expect(strikesOf(gate, 'call')).toMatchObject([
          { kind: 'box', key: 'proc.depth' },
        ]);
      });
    });
    when('[t1] it is called next', () => {
      then('it finds an empty box, and is struck for none of it', async () => {
        expect(
          await gate.invoke({
            skill: TESTDB,
            does: 'setsid sleep 321 > /dev/null &',
          }),
        ).toMatchObject({ exit: 0 });
        await expectUp(gate, ['sleep 321']);
        expect(strikesOf(gate, 'call')).toHaveLength(1);
      });
    });
  });

  given('[case5] a box that is shut with a call at work in it', () => {
    const gate = useGate('keeper-shut', 'systemd');

    when('[t0] it was by hand', () => {
      then('that call is interrupted, and told who did', async () => {
        const up = join(gate.repo.gitroot, 'at-work');
        const { said } = gate.start({
          skill: TESTDB,
          does: `echo > '${up}'; sleep 60`,
        });
        await getUntilSo(() => existsSync(up));
        const { HOME, XDG_RUNTIME_DIR } = process.env;
        Object.assign(process.env, {
          HOME: gate.home,
          XDG_RUNTIME_DIR: gate.env.XDG_RUNTIME_DIR,
        });
        try {
          const context = genContextMechKeeper(gate.repo);
          if (!context)
            throw new ConstraintError('this box can have no keeper', {
              hint: 'run it where `systemctl --user` answers: loginctl enable-linger',
            });
          await setMechKeeperBoxShut({ skill: TESTDB, now: now() }, context);
        } finally {
          Object.assign(process.env, { HOME, XDG_RUNTIME_DIR });
        }
        const heard = await said;
        expect(heard.verdicts).toEqual(['began', 'cancelled interrupted']);
        expect(heard.say).toContain('since its box was shut');
        expect(heard.say).toContain('shut by = keepers del');
        await expectUp(gate, []);
        expect(strikesOf(gate, 'call')).toEqual([]);
      });
    });
    when('[t1] it is called next', () => {
      then('its box is open again', async () => {
        await gate.invoke({
          skill: TESTDB,
          does: 'setsid sleep 331 > /dev/null &',
        });
        await expectUp(gate, ['sleep 331']);
      });
    });
  });

  given('[case6] a person with no systemd of their own', () => {
    const gate = useGate('keeper-plain', 'no-systemd');

    when('[t0] it is called', () => {
      then('it runs all the same, and what it left is told of', async () => {
        const said = await gate.invoke({
          skill: TESTDB,
          // over once that one is a `sleep`: till then it has its shell's name
          does: 'setsid sleep 341 > /dev/null & until read -r name < /proc/$!/comm && [ "$name" = sleep ]; do :; done',
        });
        expect(said).toMatchObject({ exit: 0, verdicts: ['began', 'ended'] });
        expect(said.say).toContain('outside its box, so no limit binds it');
        expect(said.say).toContain('process = sleep 341');
        await expectUp(gate, ['sleep 341']);
        expect(strikesOf(gate, 'call')).toEqual([]);
        expect(noticesOf(gate)).toMatchObject([
          { kind: 'invocation-unwatched', skill: TESTDB },
          { kind: 'process-outside', skill: TESTDB },
        ]);
      });
      then('it is told that the limits of its box bound naught', () => {
        const [notice] = noticesOf(gate);
        expect(JSON.stringify(notice)).toContain(
          'iron.ram.size, proc.depth · not set by systemd',
        );
      });
    });
  });
});
