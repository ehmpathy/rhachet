import { MalfunctionError } from 'helpful-errors';
import { addDuration, type IsoDuration, now, toMilliseconds } from 'iso-time';
import { given, then, useBeforeAll, when } from 'test-fns';

import {
  genSampleMechGate,
  HELLO,
  type SAMPLE_MECH_FILES_ASK,
  WAX,
} from '@src/.test/infra/genSampleMechGate';
import { getUntilSo } from '@src/.test/infra/getUntilSo';
import { daoMechNotice } from '@src/access/daos/daoMechNotice';
import type { MechInvocationRecord } from '@src/domain.objects/mech/MechInvocationRecord';
import { asMechTreeHash } from '@src/domain.operations/mech/tree/asMechTreeHash';
import { asQuantCount } from '@src/infra/quant/asQuantCount';
import type { IsoQuant } from '@src/infra/quant/IsoQuant';

import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

type Gate = Awaited<ReturnType<typeof genSampleMechGate>>;

const useGateWith = (slug: string, files: SAMPLE_MECH_FILES_ASK): Gate => {
  const gate = useBeforeAll(() => genSampleMechGate({ slug, files }));
  afterAll(() => gate.teardown());
  return gate;
};

/** a repo where `say.hello` has this one budget */
const useGateOf = (slug: string, budget: string): Gate =>
  useGateWith(slug, {
    own: ['skills:', `  say.hello: { budget: ${budget} }`],
  });

/** the figures of a record that began, or the test ends here */
const reportOf = (
  record: MechInvocationRecord | undefined,
): NonNullable<MechInvocationRecord['report']> => {
  if (!record?.report)
    throw new MalfunctionError('no report in this record', { record });
  return record.report;
};

/** a figure that isn't there compares as neither more nor less */
const msOf = (span: IsoDuration | null | undefined): number =>
  span ? toMilliseconds(span) : Number.NaN;
const countOf = (quant: IsoQuant | null | undefined): number =>
  quant ? asQuantCount({ quant }) : Number.NaN;

const endAll = (gate: Gate): void => {
  for (const pid of gate.getAllPids()) process.kill(pid, 'SIGKILL');
};

/** a server that listens on some port, with a word among its args that is no one else's to read */
const SERVES =
  'node -e "require(\'net\').createServer().listen(0, () => console.log(1))" hunter2 > up & while [ ! -s up ]; do sleep 0.05; done';

describe('mech.gate record', () => {
  given('[case1] an invocation that ends by itself', () => {
    const gate = useGateOf(
      'gate-record',
      "{ time: { wall: PT1M }, iron: { cpu: { rate: 'CORE 0.5' } } }",
    );

    when('[t0] it spins, forks, and exits 7', () => {
      const record = useBeforeAll(async () => {
        await gate.invoke({
          does: 'sleep 0.3 & head -c 30M /dev/zero | tail -c 29M > /dev/null; end=$((SECONDS+2)); while [ $SECONDS -lt $end ]; do :; done; wait; exit 7',
        });
        const [only, ...others] = gate.getAllRecords();
        if (!only || others.length > 0)
          throw new MalfunctionError('not one record', {
            found: others.length + (only ? 1 : 0),
          });
        return only;
      });
      then('it says who, on what, and how that ended', () => {
        expect(record).toMatchObject({
          kind: 'invocation',
          tree: gate.repo.gitroot,
          invoked: { skill: HELLO, trigg: 'call' },
          invoker: { actor: null, clone: null },
          outcome: { watch: 'watched', how: 'ended', exit: 7, loss: null },
          strike: null,
          waited: 'PT0S',
        });
        expect(record.slug).toMatch(/^[0-9a-f]{8}-\d+-\d+$/);
        expect(Date.now() - Date.parse(record.occurredAt)).toBeLessThan(60_000);
        expect(Date.parse(record.observedAt)).toBeGreaterThanOrEqual(
          Date.parse(record.occurredAt),
        );
      });
      then('each figure is as the kernel had it', () => {
        const { used, slowed } = reportOf(record);
        const wallMs = msOf(used.time.wall);
        expect(wallMs).toBeGreaterThan(900);
        expect(wallMs).toBeLessThan(20_000);
        // half a core at most, and a little for the first period
        expect(msOf(used.time.cpu)).toBeGreaterThan(100);
        expect(msOf(used.time.cpu)).toBeLessThan(wallMs * 0.5 + 200);
        expect(countOf(used.iron.ram.size.max)).toBeGreaterThan(29 * 1024 ** 2);
        expect(countOf(used.proc.depth.max)).toBeGreaterThanOrEqual(3);
        expect(used.proc.width).toEqual('TASK 1');
        expect(used.iron.disk).toEqual(null);
        // it wanted a core, and had half of one
        expect(msOf(slowed.byBudget['iron.cpu.rate'])).toBeGreaterThan(100);
        expect(msOf(slowed.byBox)).toBeGreaterThanOrEqual(0);
      });
      then('it says how full both sums were', () => {
        const { around } = reportOf(record);
        expect(around).toMatchObject({
          load1: expect.any(Number),
          box: null,
          disk: null,
          sums: {
            tree8: asMechTreeHash({ path: gate.repo.gitroot }),
            role: { of: '.this.any', proc: { width: 'TASK 1' } },
            repo: { of: '*', proc: { width: 'TASK 1' } },
          },
        });
        for (const sum of [around.sums?.role, around.sums?.repo]) {
          expect(sum?.node).toMatch(/^[0-9a-f]{8}\.\d+$/);
          expect(countOf(sum?.iron.cpu.rate)).toBeGreaterThan(0.01);
          expect(countOf(sum?.iron.cpu.rate)).toBeLessThan(1);
          expect(countOf(sum?.iron.ram.size.max)).toBeGreaterThan(0);
        }
      });
      then('it says what the watch itself used, which is little', () => {
        expect(msOf(record.overhead?.time.cpu)).toBeLessThan(200);
        const ram = countOf(record.overhead?.iron.ram.size.max);
        expect(ram).toBeGreaterThan(0);
        // its own alone: what node had, who started it, is some forty times that
        expect(ram).toBeLessThan(4 * 1024 ** 2);
      });
      then('no settler was asked, and no file waits for one', () => {
        expect(gate.getAsked()).toEqual([]);
        expect(gate.getAllFiles()).toEqual([]);
      });
    });
  });

  given('[case2] each trigg', () => {
    const gate = useGateWith('gate-record-trigg', {});
    const recordOf = async (
      ask: Omit<Parameters<Gate['invoke']>[0], 'does'>,
    ): Promise<MechInvocationRecord | undefined> => {
      await gate.invoke({ ...ask, does: 'exit 0' });
      return gate.getAllRecords().at(-1);
    };

    when('[t0] a call has a secret among its words', () => {
      then('no record has them', async () => {
        const record = await recordOf({
          invoke: 'rhx say.hello --key hunter2',
        });
        expect(record?.invoked).toEqual({ skill: HELLO, trigg: 'call' });
        expect(JSON.stringify(record)).not.toContain('hunter2');
      });
    });
    when('[t1] a cron, a sock, and a hook invoke it', () => {
      then('each says its call, and which trigg it was for', async () => {
        for (const trigg of ['cron://PT1H', 'sock://github.events']) {
          const record = await recordOf({
            trigg,
            invoke: 'rhx say.hello',
            flags: ['--trigg8', '5c1f09aa'],
          });
          expect(record?.invoked).toEqual({
            skill: HELLO,
            trigg,
            invoke: 'rhx say.hello',
            trigg8: '5c1f09aa',
          });
        }
        const trigg = 'hook://brain.onStop';
        const record = await recordOf({ trigg, invoke: 'rhx a' });
        expect(record?.invoked).toEqual({
          skill: HELLO,
          trigg,
          invoke: 'rhx a',
        });
      });
    });
    when('[t2] a clone called it', () => {
      then('its actor is found by whose dir that clone is in', async () => {
        const actor = 'actor.via.slug=surfer';
        mkdirSync(
          join(
            gate.repo.gitroot,
            '.agent/.actors',
            actor,
            'clones/serial=8c1f-0a',
          ),
          { recursive: true },
        );
        const known = await recordOf({ flags: ['--clone', '8c1f-0a'] });
        expect(known?.invoker).toEqual({ actor, clone: '8c1f-0a' });
        const other = await recordOf({ flags: ['--clone', 'no-one'] });
        expect(other?.invoker).toEqual({ actor: null, clone: 'no-one' });
      });
    });
    when('[t3] a hook is joined, and exits 2', () => {
      then('its exit is in the record, as its dispatcher read it', async () => {
        await gate.joinHook({ does: 'exit 2' }).said;
        expect(gate.getAllRecords().at(-1)?.outcome).toEqual({
          watch: 'watched',
          how: 'ended',
          exit: 2,
          loss: null,
        });
      });
    });
    when('[t4] a hook runs out of time', () => {
      then('it is timed out, and no strike is to be settled', async () => {
        await gate.invoke({
          trigg: 'hook://brain.onStop',
          flags: ['--timeout', '0.2'],
          does: 'sleep 60',
        });
        expect(gate.getAllRecords().at(-1)?.outcome).toEqual({
          watch: 'watched',
          how: 'timedout',
        });
        // a clone's dir is new here, so the flat file was asked for anew
        expect(gate.getAsked()).not.toContain('mech settle');
      });
    });
  });

  given('[case3] a budget that is broken', () => {
    const gate = useGateOf(
      'gate-record-broke',
      "{ time: { wall: PT0.6S }, proc: { depth: 'TASK 12' } }",
    );

    when('[t0] a settler does its job', () => {
      then('it is asked for that one, and its text is said', async () => {
        gate.setPeer('echo "🧊 ended at its budget"');
        const said = await gate.invoke({ does: 'sleep 60' });
        expect(said).toMatchObject({
          exit: 201,
          verdicts: ['began', 'cancelled time.wall'],
          say: '🧊 ended at its budget\n',
        });
        const [words, job, ...others] = gate.getAsked();
        expect(words).toEqual('mech settle');
        expect(job).toMatch(/^invocation\t[0-9a-f]{8}-\d+-\d+$/);
        expect(others).toEqual([]);
        // that line is the settler's to write, since a strike goes in it
        expect(gate.getAllRecords()).toEqual([]);
        expect(gate.getAllFiles()).toEqual([]);
      });
    });

    when('[t1] that settler fails', () => {
      then('the file stays, with all it needs, for the next gate', async () => {
        gate.setPeer('exit 1');
        await gate.invoke({
          does: 'for i in $(seq 40); do sleep 60 & done; wait',
        });
        const [owed] = gate.getAllRecordsOwed();
        expect(owed).toMatchObject({
          outcome: { how: 'cancelled', cause: 'proc.depth' },
          strike: null,
          report: {
            used: { proc: { depth: { max: 'TASK 12' } } },
            cleanup: { left: [] },
          },
        });
        const { freed } = reportOf(owed).cleanup;
        expect(countOf(freed?.iron.ram.size)).toBeGreaterThan(0);
        expect(countOf(freed?.proc.depth)).toBeGreaterThan(1);
        expect(gate.getAllFiles()).toEqual([owed?.slug]);
      });
      then(
        'that one has it asked once more, and waits on it nowhere',
        async () => {
          gate.setPeer('sleep 3');
          const [slug] = gate.getAllFiles();
          const said = await gate.invoke({ does: 'exit 0' });
          expect(toMilliseconds(said.wall)).toBeLessThan(2000);
          expect(gate.getAllFiles()).toEqual([slug]);
          await getUntilSo(() => gate.getAllFiles().length === 0);
          expect(gate.getAsked()).toContain(`invocation\t${slug}`);
        },
      );
      then('after three tries it is on record, with no strike', async () => {
        gate.setPeer('exit 1');
        await gate.invoke({ does: 'sleep 60' });
        const [slug] = gate.getAllFiles();
        for (const _ of [2, 3, 4]) {
          expect(gate.getAllFiles()).toEqual([slug]);

          // a try that is waited for, as an init has it: a start has the same one made, and goes on
          execFileSync(gate.gate, ['reap', gate.repo.gitroot], {
            env: gate.env,
          });
        }
        expect(gate.getAllFiles()).toEqual([]);
        expect(
          gate.getAllRecords().filter((record) => record.slug === slug),
        ).toMatchObject([
          { outcome: { how: 'cancelled', cause: 'time.wall' }, strike: null },
        ]);

        // who invoked it is long gone, so the next stop tells that no strike came of it
        const notices = daoMechNotice.get.all({
          place: { tree: gate.repo.gitroot, runtime: gate.runtimeOfTree },
        });
        expect(notices).toMatchObject([
          { notice: { kind: 'write-lost', skill: HELLO } },
        ]);
        expect(JSON.stringify(notices)).toContain('went = cancelled time.wall');
      });
    });

    when('[t2] its settler hands back what no caller needs', () => {
      then(
        'the caller has its text, and waits on none of the rest',
        async () => {
          const once = join(gate.repo.gitroot, 'once');
          gate.setPeer(
            `if mkdir '${once}' 2> /dev/null; then printf 'its text\\n\\0kills\\t${HELLO}\\nledger\\n'; else sleep 5; fi`,
          );
          const said = await gate.invoke({ does: 'sleep 60' });
          expect(said).toMatchObject({ exit: 201, say: 'its text\n' });
          expect(toMilliseconds(said.wall)).toBeLessThan(4000);
          await getUntilSo(() => gate.getAsked().at(-1) === 'ledger');
          expect(gate.getAsked().slice(-3)).toEqual([
            'mech settle',
            `kills\t${HELLO}`,
            'ledger',
          ]);
        },
      );
    });
  });

  given('[case4] a process left alive', () => {
    when('[t0] a budget reaches it', () => {
      const gate = useGateOf('gate-record-left', '{ time: { wall: PT1M } }');
      then('a settler is asked, and its file tells all of it', async () => {
        gate.setPeer('exit 1');
        await gate.invoke({ does: SERVES });
        const [owed] = gate.getAllRecordsOwed();
        expect(owed?.outcome).toMatchObject({ how: 'ended', exit: 0 });
        expect(reportOf(owed).cleanup.left).toEqual(['node -e']);
        expect(reportOf(owed).cleanup.freed).not.toEqual(null);
        // the whole of its command is for the one who called, and never for the ledger
        expect(JSON.stringify(owed)).not.toContain('hunter2');
        const [name = ''] = gate.getAllFiles();
        expect(
          readFileSync(join(gate.runtimeOfTree, 'invocations', name), 'utf8'),
        ).toMatch(/^proc\t\d+\t\d+\tnode -e .* hunter2\tport \d+$/m);
        expect(gate.getAllPids()).toEqual([]);
      });
    });
    when('[t1] no budget does', () => {
      const gate = useGateWith('gate-record-free', {});
      then('its record names what goes on, and no one is asked', async () => {
        const { stdout } = await gate.invoke({
          // over once that one is a `sleep`: till then it has its shell's name
          does: 'sleep 60 > /dev/null 2>&1 & until read -r name < /proc/$!/comm && [ "$name" = sleep ]; do :; done; echo $!',
        });
        process.kill(Number(stdout));
        expect(gate.getAllRecords()).toMatchObject([
          {
            outcome: { how: 'ended', exit: 0 },
            report: { cleanup: { left: ['sleep 60'], freed: null } },
          },
        ]);
        expect(gate.getAsked()).toEqual([]);
      });
    });
    when('[t2] someone asks what is alive in a node', () => {
      const gate = useGateWith('gate-record-procs', {});
      then('each is told, by its age and what it listens on', async () => {
        const { said } = gate.start({ does: `${SERVES}; wait` });
        await getUntilSo(() => existsSync(join(gate.repo.gitroot, 'up')));
        const text = (): string =>
          existsSync(gate.nodes)
            ? execFileSync(gate.gate, ['procs', gate.nodes]).toString('utf8')
            : '';
        await getUntilSo(() =>
          /^proc\t\d+\t\d+\tnode -e .*\tport \d+$/m.test(text()),
        );
        endAll(gate);
        await said;
      });
    });
  });

  given('[case5] one that was turned away', () => {
    const gate = useGateOf('gate-record-full', "{ proc: { width: 'TASK 1' } }");
    when('[t0] its skill is full', () => {
      then('a call that found it so is for a settler', async () => {
        gate.setPeer('exit 1');
        const first = gate.start({ does: 'sleep 60' });
        await getUntilSo(() => gate.getAllPids().length > 0);
        expect(await gate.invoke({ does: 'exit 0' })).toMatchObject({
          exit: 2,
          verdicts: ['refused skill-full'],
        });
        const [owed, ...others] = gate.getAllRecordsOwed();
        expect(others).toEqual([]);
        expect(owed).toMatchObject({
          outcome: { how: 'refused', cause: 'skill-full' },
          report: null,
        });
        expect(msOf(owed?.waited)).toBeLessThan(3000);
        endAll(gate);
        await first.said;
      });
    });
    when('[t1] a hook waits for a place, in vain', () => {
      then('its record says how long, and no one is asked', async () => {
        const trigg = 'hook://brain.onStop';
        const [owed] = gate.getAllFiles();
        const first = gate.start({ trigg, does: 'sleep 60' });
        await getUntilSo(() => gate.getAllPids().length > 0);
        await gate.invoke({
          trigg,
          flags: ['--within', '0.5'],
          does: 'exit 0',
        });
        const [refused] = gate
          .getAllRecords()
          .filter((record) => record.outcome.how === 'refused');
        expect(refused).toMatchObject({
          outcome: { cause: 'skill-full' },
          report: null,
        });
        expect(msOf(refused?.waited)).toBeGreaterThan(300);
        expect(msOf(refused?.waited)).toBeLessThan(3000);
        // a settler may be asked once more for the call of the test before this one, and for no other
        const askedFor = gate
          .getAsked()
          .filter((line) => line.startsWith('invocation\t'));
        expect(new Set(askedFor)).toEqual(new Set([`invocation\t${owed}`]));
        endAll(gate);
        await first.said;
      });
    });
  });

  given('[case6] an invocation whose gate died', () => {
    const gate = useGateOf('gate-record-dead', '{ time: { wall: PT1M } }');
    when('[t0] the next one begins', () => {
      then('it is lost, with what its node told still', async () => {
        const { gate: child, said } = gate.start({
          does: 'head -c 30M /dev/zero | tail -c 29M > /dev/null; echo 1 > up; sleep 60',
        });
        await getUntilSo(() => existsSync(join(gate.repo.gitroot, 'up')));
        child.kill('SIGKILL');
        await once(child, 'exit');
        gate.setPeer('exit 1');
        await gate.invoke({ does: 'exit 0' });
        await said;
        const [lost] = gate.getAllRecordsOwed();
        expect(lost).toMatchObject({
          outcome: { watch: 'watched', how: 'lost' },
          waited: null,
          overhead: null,
        });
        const { used } = reportOf(lost);
        expect(used.time.wall).toEqual(null);
        expect(msOf(used.time.cpu)).toBeGreaterThan(0);
        expect(countOf(used.iron.ram.size.max)).toBeGreaterThan(29 * 1024 ** 2);
        expect(gate.getAllPids()).toEqual([]);
        expect(gate.getAllNodes()).toEqual([]);
      });
    });
  });

  given('[case7] a ledger', () => {
    const gate = useGateWith('gate-record-ledger', {});
    when('[t0] the day has no file yet', () => {
      then('it is made, for its person alone, and looked at', async () => {
        rmSync(join(gate.ledger, '..'), { recursive: true });
        await gate.invoke({ does: 'exit 0' });
        expect(gate.getAllRecords().length).toEqual(1);
        // by one that the call did not wait on
        await getUntilSo(() => gate.getAsked().length > 1);
        expect(gate.getAsked()).toEqual(['mech settle', 'ledger']);
        expect(statSync(gate.ledger).mode & 0o777).toEqual(0o700);
      });
    });
    when('[t1] forty end at the same time', () => {
      then('each line is whole', async () => {
        const all = await Promise.all(
          Array.from({ length: 40 }, () => gate.invoke({ does: 'exit 0' })),
        );
        expect(all.every((said) => said.exit === 0)).toEqual(true);
        const slugs = gate.getAllRecords().flatMap((record) => [record.slug]);
        expect(new Set(slugs).size).toEqual(41);
      });
      then('none used more cpu than it had time for', () => {
        // one process has one core at most. a clock that is set once it has begun says it had more, where the box is busy
        const over = gate.getAllRecords().flatMap((record) => {
          const { wall, cpu } = reportOf(record).used.time;
          return msOf(cpu) > msOf(wall) + 1 ? [{ wall, cpu }] : [];
        });
        expect(over).toEqual([]);
      });
      then('none is lost as its file is closed under them', async () => {
        const day = now().slice(0, 10);
        const open = join(gate.ledger, `${day}.jsonl`);
        let parts = 0;
        const setClosed = () => {
          if (!existsSync(open)) return;
          parts += 1;
          renameSync(open, join(gate.ledger, `${day}.${parts}.jsonl`));
        };

        // under them each few ms, and once more behind each ten, however busy this box is
        const closer = setInterval(setClosed, 3);
        try {
          for (const _ of [1, 2, 3, 4]) {
            await Promise.all(
              Array.from({ length: 10 }, () => gate.invoke({ does: 'exit 0' })),
            );
            setClosed();
          }
        } finally {
          clearInterval(closer);
        }
        const slugs = gate.getAllRecords().flatMap((record) => [record.slug]);
        expect(new Set(slugs).size).toEqual(81);
        expect(parts).toBeGreaterThan(1);
      });
    });
    when('[t2] it takes no line', () => {
      then('a settler is asked, and the skill ran as ever', async () => {
        rmSync(gate.ledger, { recursive: true });
        writeFileSync(gate.ledger, '');
        expect(await gate.invoke({ does: 'echo hi' })).toMatchObject({
          exit: 0,
          stdout: 'hi\n',
        });
        expect(gate.getAsked().at(-1)).toMatch(/^invocation\t/);
      });
    });
    when('[t3] its disk is full', () => {
      then('a settler is asked, and the skill ran as ever', async () => {
        rmSync(gate.ledger, { force: true });
        mkdirSync(gate.ledger);

        // the kernel opens it, and answers each write with ENOSPC
        for (const at of [now(), addDuration(now(), 'P1D')])
          symlinkSync(
            '/dev/full',
            join(gate.ledger, `${at.slice(0, 10)}.jsonl`),
          );
        const asked = gate.getAsked().length;
        expect(await gate.invoke({ does: 'echo hi; exit 4' })).toMatchObject({
          exit: 4,
          stdout: 'hi\n',
        });
        expect(gate.getAsked().slice(asked).join('\n')).toMatch(
          /^invocation\t/m,
        );
      });
    });
  });

  given('[case8] a rate of cpu that is spent', () => {
    const gate = useGateOf(
      'gate-record-rate',
      "{ time: { wall: PT1M }, iron: { cpu: { rate: 'CORE 0.2' } } }",
    );

    /** that many spin for 2 s, and then it says what the kernel has of its own node */
    const getCountsOf = async (input: { spinners: number }) => {
      const { stdout } = await gate.invoke({
        does: [
          `for i in $(seq ${input.spinners}); do timeout 2 bash -c 'while :; do :; done' & done; wait`,
          'node=/sys/fs/cgroup$(cut -d: -f3 /proc/self/cgroup)',
          'grep "^some" $node/cpu.pressure; grep throttled_usec $node/cpu.stat',
        ].join('\n'),
      });
      return {
        pressureMs: Number(/total=(\d+)/.exec(stdout)?.[1]) / 1000,
        throttledMs: Number(/throttled_usec (\d+)/.exec(stdout)?.[1]) / 1000,
        byBoxMs: msOf(reportOf(gate.getAllRecords().at(-1)).slowed.byBox),
      };
    };

    // the kernel has a wait for the rate as pressure too, so the box is blamed for what is left of that alone. how much of each
    // there is depends on who else is on this box
    for (const [index, spinners] of [1, 4].entries())
      when(`[t${index}] with ${spinners} at it`, () => {
        then('that wait is not put down to the box', async () => {
          const counts = await getCountsOf({ spinners });
          expect(counts.throttledMs).toBeGreaterThan(0);
          const left = Math.max(0, counts.pressureMs - counts.throttledMs);
          expect(counts.byBoxMs).toBeLessThanOrEqual(left + 100);
        });
      });
  });

  given('[case9] a skill that calls a skill', () => {
    const gate = useGateWith('gate-record-nest', {});
    when('[t0] both end', () => {
      then('each has its record; the sums are of its invoker', async () => {
        const nested = `'${gate.gate}' start --tree '${gate.repo.gitroot}' --skill '${WAX}' --trigg call --invoke - --words -- true`;
        await gate.invoke({ does: `${nested}; exit 0` });
        await getUntilSo(() => gate.getAllRecords().length === 2);
        const all = gate.getAllRecords();
        expect(all.flatMap((record) => [record.invoked.skill]).sort()).toEqual(
          [HELLO, WAX].sort(),
        );
        for (const record of all)
          expect(reportOf(record).around.sums).toMatchObject({
            role: { of: '.this.any', proc: { width: 'TASK 1' } },
            repo: { proc: { width: 'TASK 1' } },
          });
      });
    });
  });
});
