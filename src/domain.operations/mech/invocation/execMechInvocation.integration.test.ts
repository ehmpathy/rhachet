import { now } from 'iso-time';
import { given, then, useBeforeAll, when } from 'test-fns';

import { genSampleHookDispatchRule } from '@src/.test/assets/genSampleHookDispatchRule';
import {
  genSampleMechGate,
  HELLO,
  type SAMPLE_MECH_FILES_ASK,
} from '@src/.test/infra/genSampleMechGate';
import { genTestMechTreeDir } from '@src/.test/infra/genTestMechTreeDir';
import { getUntilSo } from '@src/.test/infra/getUntilSo';
import { daoMechNotice } from '@src/access/daos/daoMechNotice';
import { daoMechQuarantineOrder } from '@src/access/daos/daoMechQuarantineOrder';
import { asHookDispatchManifestText } from '@src/domain.operations/brains/dispatch/asHookDispatchManifestText';
import { setMechQuarantineOrder } from '@src/domain.operations/mech/quarantine/setMechQuarantineOrder';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { getOneProcStartTicks } from '@src/infra/proc/getOneProcStartTicks';

import { randomUUID } from 'node:crypto';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  truncateSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { execMechInvocation } from './execMechInvocation';
import type { MechGateTrigg } from './gate/asMechGateArgs';

jest.setTimeout(120_000);

type Gate = Awaited<ReturnType<typeof genSampleMechGate>>;

const envWas = { ...process.env };
const cwdWas = process.cwd();

/** a repo with one skill, `say.hello`, whose body each case writes */
const useCalls = (slug: string, files: SAMPLE_MECH_FILES_ASK = {}) => {
  const gate = useBeforeAll(async () => {
    const made = await genSampleMechGate({ slug, files });
    made.setPeerReal();
    mkdirSync(join(made.repo.gitroot, '.git'));
    return made;
  });
  beforeAll(() => {
    process.env = { ...envWas, ...gate.env };
    process.chdir(gate.repo.gitroot);
  });
  afterAll(() => {
    process.chdir(cwdWas);
    process.env = envWas;
    gate.teardown();
  });
  return gate;
};

const call = (
  gate: Gate,
  ask: {
    does: string;
    args?: string[];
    stdin?: string;
    path?: string | null;
    platform?: string;
    trigg?: MechGateTrigg;
    clone?: string;
  },
) => {
  const path = join(
    gate.repo.gitroot,
    '.agent/repo=.this/role=any/skills/say.hello.sh',
  );
  writeFileSync(path, `#!/usr/bin/env bash\n${ask.does}\n`);
  chmodSync(path, 0o755);
  const at = ask.path === undefined ? gate.gate : ask.path;
  return execMechInvocation(
    {
      skill: { repo: '.this', role: 'any', slug: 'say.hello', path },
      args: ask.args ?? [],
      trigg: ask.trigg ?? { kind: 'call' },
      clone: ask.clone ?? null,
      stdin: { text: ask.stdin ?? '' },
      stdout: 'read',
    },
    {
      platform: ask.platform ?? 'linux',
      gate:
        at === null ? { path: null, lack: 'absent' } : { path: at, lack: null },
    },
  );
};

/** what is told, with this run's own paths, pids, and times left out */
const asStable = (input: { text: string }, gate: Gate): string =>
  input.text
    .split(gate.repo.gitroot)
    .join('<tree>')
    .replace(/pid \d+/g, 'pid <pid>')
    .replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, '<time>')
    .replace(/measured [\d.]+s/g, 'measured <span>')
    .replace(/cpu share = .*/g, 'cpu share = <share>')
    .replace(/killed = \d+ at once/g, 'killed = <count> at once');

describe('execMechInvocation', () => {
  given('[case1] a skill that no budget reaches', () => {
    const gate = useCalls('exec-plain');

    when('[t0] it ends well', () => {
      then('its output, its args, and its stdin are its own', () => {
        const ran = call(gate, {
          does: 'read -r line; echo "$line|$1|$2"; echo aside >&2',
          args: ["it's $HOME", 'a|b'],
          stdin: 'from a pipe\n',
        });
        const records = gate.getAllRecords();
        expect(records).toHaveLength(1);
        expect(ran).toEqual({
          slug: records[0]?.slug,
          outcome: { watch: 'watched', how: 'ended', exit: 0, loss: null },
          exit: 0,
          said: '',
          stdout: "from a pipe|it's $HOME|a|b\n",
          stderr: 'aside\n',
        });
      });
    });
    when('[t1] it exits by a code that rhachet has a use for', () => {
      then('it is read as its own', () => {
        for (const exit of [2, 201, 124]) {
          const ran = call(gate, { does: `exit ${exit}` });
          expect(ran.exit).toEqual(exit);
          expect(ran.outcome).toMatchObject({ how: 'ended', exit });
          expect(ran.said).toEqual('');
        }
      });
    });
    when('[t2] its last words are ones that a gate would say', () => {
      then('they are its stderr, and no verdict', () => {
        const does = `printf 'verdict 18\\ncancelled time.wall\\n' >&2; exit 3`;
        const ran = call(gate, { does });
        expect(ran.outcome).toMatchObject({ how: 'ended', exit: 3 });
        expect(ran.stderr).toEqual('verdict 18\ncancelled time.wall\n');
      });
    });
    when('[t3] it says more than one MiB on its stderr', () => {
      then('it goes on to its own end, and the last of it is there', () => {
        const ran = call(gate, {
          does: 'head -c 3000000 /dev/zero | tr "\\0" x >&2; echo last >&2; exit 4',
        });
        expect(ran.exit).toEqual(4);
        expect(ran.stderr.endsWith('xlast\n')).toEqual(true);
        expect(ran.stderr.length).toBeLessThanOrEqual(1024 * 1024);
      });
    });
    when('[t4] it is of a sock', () => {
      then('its env says whose event it has: the tree, or a clone', () => {
        // what one prints goes to the journal, so it says it by a file
        const does = 'echo "${RHACHET_SOCK_FOR-none}" >> said.log';
        const trigg: MechGateTrigg = {
          kind: 'sock',
          address: 'sock://pulls',
          invoke: 'rhx say.hello',
          role: { repo: '.this', role: 'any' },
          trigg8: '0a1b2c3d',
          strikes: 'yes',
        };
        const clone = '0b1c2d3e-0000-4000-8000-000000000001';
        call(gate, { does, trigg, clone });
        call(gate, { does, trigg });
        call(gate, { does });
        const said = join(gate.repo.gitroot, 'said.log');
        expect(getFileContentOrNull({ path: said })).toEqual(
          `@:${clone}\ntree\nnone\n`,
        );
      });
    });
    when('[t5] it reads its env', () => {
      then(
        'its dir and the stand-ins are there, and no hook of its invoker',
        () => {
          process.env.RHACHET_MECH_HOOK = 'x';
          const ran = call(gate, {
            does: 'echo "$RHACHET_MECH_DIR|${RHACHET_MECH_HOOK-none}"; [ -d "$RHACHET_MECH_DIR" ]',
          });
          delete process.env.RHACHET_MECH_HOOK;
          expect(ran.exit).toEqual(0);
          expect(ran.stdout).toEqual(
            `${gate.repo.gitroot}/.agent/.cache/repo=.this/role=any/skill=say.hello|none\n`,
          );
        },
      );
    });
  });

  given('[case2] a skill with a budget', () => {
    const gate = useCalls('exec-budget', {
      own: ['skills: { say.hello: { budget: { time: { wall: PT0.5S } } } }'],
    });

    when('[t0] it is past its wall', () => {
      const ran = useBeforeAll(async () => ({
        ...call(gate, { does: 'echo so far; echo aside >&2; sleep 30' }),
      }));
      then('it is cancelled, and says which limit', () => {
        expect(ran.outcome).toEqual({
          watch: 'watched',
          how: 'cancelled',
          cause: 'time.wall',
        });
        expect(ran.exit).toEqual(201);
        expect(ran.stdout).toEqual('so far\n');
        expect(ran.stderr).toEqual('aside\n');
        expect(asStable({ text: ran.said }, gate)).toMatchSnapshot();
      });
    });
    when('[t1] it leaves a process', () => {
      then('its exit is its own, and the process is ended and named', () => {
        const ran = call(gate, { does: 'setsid sleep 60 > /dev/null 2>&1 &' });
        expect(ran.exit).toEqual(0);
        expect(ran.outcome).toMatchObject({ how: 'ended', exit: 0 });
        expect(asStable({ text: ran.said }, gate)).toMatchSnapshot();
        expect(gate.getAllPids()).toEqual([]);
      });
    });
    when('[t2] its gate dies at work', () => {
      then(
        'it is lost, what it left is over, and it is never run twice',
        async () => {
          // it lets its stdout go, or the read of it would last as long as the sleep does
          const began = Date.now();
          const ran = call(gate, {
            does: 'echo once; exec > /dev/null; kill -9 $PPID; sleep 60',
          });
          expect(Date.now() - began).toBeLessThan(30_000);
          expect(ran.outcome).toEqual({ watch: 'watched', how: 'lost' });
          expect(ran.exit).toEqual(1);
          expect(ran.stdout).toEqual('once\n');
          expect(asStable({ text: ran.said }, gate)).toMatchSnapshot();
          await getUntilSo(() => gate.getAllFiles().length === 0);
          expect(gate.getAllPids()).toEqual([]);
        },
      );
    });
    when('[t3] a quarantine set by hand is there', () => {
      then('it never starts, and says by whom and how to lift it', async () => {
        await quarantine(gate);
        const ran = call(gate, { does: 'echo ran' });
        expect(ran.outcome).toEqual({
          watch: 'watched',
          how: 'refused',
          cause: 'quarantined',
        });
        expect(ran).toMatchObject({ exit: 2, stdout: '', stderr: '' });
        expect(asStable({ text: ran.said }, gate)).toMatchSnapshot();
      });
    });
  });

  given('[case3] a box where no gate can take it', () => {
    const gate = useCalls('exec-no-gate', {
      own: ['skills: { say.hello: { budget: { time: { wall: PT0.2S } } } }'],
    });

    when('[t0] this install has none', () => {
      const ran = useBeforeAll(async () => ({
        ...call(gate, {
          path: null,
          does: 'sleep 0.4; echo "$RHACHET_MECH_DIR"; exit 5',
        }),
      }));
      then('it runs past its limit, with its own exit', () => {
        expect(ran.outcome).toEqual({
          watch: 'unwatched',
          how: 'ended',
          exit: 5,
          loss: null,
        });
        expect(ran.exit).toEqual(5);
        expect(ran.stdout).toContain('/skill=say.hello\n');
      });
      then('it says that no limit bound it, and so does a notice', () => {
        expect(asStable({ text: ran.said }, gate)).toMatchSnapshot();
        const notices = daoMechNotice.get.all({
          place: { tree: gate.repo.gitroot, runtime: null },
        });
        expect(notices).toMatchObject([
          { notice: { kind: 'invocation-unwatched', text: ran.said } },
        ]);
      });
      then('it is on record, unwatched', () => {
        const [record, ...others] = gate.getAllRecords();
        expect(others).toEqual([]);
        expect(record).toMatchObject({
          outcome: { watch: 'unwatched', how: 'ended', exit: 5 },
          strike: null,
          overhead: null,
          report: { unkept: ['time.wall'], used: { time: { cpu: null } } },
        });
      });
    });
    when('[t1] a signal ends it', () => {
      then('its exit is 128 and that signal, as a shell has it', () => {
        expect(call(gate, { path: null, does: 'kill -TERM $$' }).exit).toEqual(
          143,
        );
      });
    });
    when(
      '[t2] the gate is of some other version, and says a word we lack',
      () => {
        then('it runs, once', () => {
          const other = join(gate.home, 'other.gate');
          writeFileSync(
            other,
            `#!/bin/sh\nprintf 'verdict 13\\nunable flags\\n' >&2\nexit 1\n`,
            { mode: 0o755 },
          );
          const ran = call(gate, { path: other, does: 'echo ran' });
          expect(ran.outcome).toMatchObject({
            watch: 'unwatched',
            how: 'ended',
          });
          expect(ran.stdout).toEqual('ran\n');
          expect(asStable({ text: ran.said }, gate)).toMatchSnapshot();
        });
      },
    );
    when(
      '[t3] it is inside a disk fence, and the gate out there is gone',
      () => {
        then("its dir is its invoker's, the one it may write in", () => {
          process.env.RHACHET_MECH_GATE = '/nowhere/at/all';
          process.env.RHACHET_MECH_DIR = '/its/invokers/own';
          const ran = call(gate, { does: 'echo "$RHACHET_MECH_DIR"' });
          delete process.env.RHACHET_MECH_GATE;
          delete process.env.RHACHET_MECH_DIR;
          expect(ran.outcome).toMatchObject({ watch: 'unwatched', exit: 0 });
          expect(ran.stdout).toEqual('/its/invokers/own\n');
        });
      },
    );
    when('[t4] a quarantine is there', () => {
      then('it is refused all the same, counted, and on record', async () => {
        await quarantine(gate);
        const ran = call(gate, { path: null, does: 'echo ran' });
        expect(ran.outcome).toEqual({
          watch: 'unwatched',
          how: 'refused',
          cause: 'quarantined',
        });
        expect(ran).toMatchObject({ exit: 2, stdout: null });
        expect(ran.said).toContain('is quarantined');
        expect(
          daoMechQuarantineOrder.refused.get({
            place: { kind: 'tree', tree: gate.repo.gitroot },
            reach: REACH,
          }).count,
        ).toEqual(1);
        expect(gate.getAllRecords().at(-1)).toMatchObject({
          outcome: { watch: 'unwatched', how: 'refused' },
          report: null,
        });
      });
    });
  });

  given(
    '[case4] a box with no gate, and a skill that no budget reaches',
    () => {
      const gate = useCalls('exec-no-gate-no-budget');
      when('[t0] it is called', () => {
        then('not a word of ours, and one record', () => {
          const ran = call(gate, { path: null, does: 'echo ran' });
          expect(ran).toMatchObject({ exit: 0, said: '', stdout: 'ran\n' });
          expect(gate.getAllRecords()).toMatchObject([{ slug: ran.slug }]);
        });
      });
      when('[t1] the ledger can not be written', () => {
        then('it runs, with not a word on its own output', () => {
          const days = readdirSync(gate.ledger);
          for (const day of days) chmodSync(join(gate.ledger, day), 0o444);
          chmodSync(gate.ledger, 0o555);
          const ran = call(gate, { path: null, does: 'echo ran' });
          chmodSync(gate.ledger, 0o755);
          expect(ran).toMatchObject({ exit: 0, said: '', stdout: 'ran\n' });
          expect(
            daoMechNotice.get.all({
              place: { tree: gate.repo.gitroot, runtime: gate.runtimeOfTree },
            }),
          ).toMatchObject([{ notice: { kind: 'write-lost' } }]);
        });
      });
      when('[t2] it begins a day, and a day before is past its limit', () => {
        then('that one is closed too, by a settler of its own', async () => {
          for (const day of readdirSync(gate.ledger))
            rmSync(join(gate.ledger, day));
          const past = join(gate.ledger, '2020-01-01.jsonl');
          writeFileSync(past, '');
          truncateSync(past, 129 * 1024 ** 2);
          const ran = call(gate, { path: null, does: 'echo ran' });
          expect(ran).toMatchObject({ exit: 0, said: '', stdout: 'ran\n' });
          await getUntilSo(() => !existsSync(past));
        });
      });
    },
  );

  given('[case5] a box that is not linux', () => {
    const gate = useCalls('exec-offlinux', {
      own: ['skills: { say.hello: { budget: { time: { wall: PT0.2S } } } }'],
    });
    when('[t0] it is called', () => {
      then('it is the plain start of before: no record, no word', () => {
        const ran = call(gate, {
          platform: 'darwin',
          does: 'echo "${RHACHET_MECH_DIR-none}"; echo aside >&2; exit 3',
        });
        expect(ran).toEqual({
          slug: null,
          outcome: null,
          exit: 3,
          said: '',
          stdout: 'none\n',
          stderr: 'aside\n',
        });
        expect(gate.getAllRecords()).toEqual([]);
      });
    });
  });

  given('[case6] a call from inside a hook that is a plain command', () => {
    const gate = useCalls('exec-in-hook', {
      own: ['skills: { say.hello: { budget: { time: { wall: PT0.5S } } } }'],
    });

    when('[t0] it ends well', () => {
      then("it is that hook's, on record by the hook's own line", () => {
        const { ran } = callInHook(gate, { does: 'echo ran' });
        expect(ran).toMatchObject({ exit: 0, said: '', stdout: 'ran\n' });
        expect(gate.getAllRecords().at(-1)).toMatchObject({
          invoked: { trigg: 'hook://brain.onTool', invoke: LINE },
        });
      });
    });
    when('[t1] it is past its budget', () => {
      then('that hook is struck, and its dir says it was stopped', () => {
        const { ran, stopped } = callInHook(gate, { does: 'sleep 30' });
        expect(ran.exit).toEqual(201);
        expect(stopped).toEqual('cancelled time.wall\n');
        expect(gate.getAllRecords().at(-1)).toMatchObject({
          invoked: { trigg: 'hook://brain.onTool' },
          strike: { key: 'time.wall' },
        });
      });
    });
    when('[t2] no gate is here, and that hook is quarantined', () => {
      then('it is refused, and its dir says so', async () => {
        await quarantine(gate, 'hook://brain.onTool');
        const ask = { does: 'echo ran', path: null };
        const { ran, stopped } = callInHook(gate, ask);
        expect(ran).toMatchObject({ exit: 2, stdout: null });
        expect(stopped).toEqual('refused quarantined\n');
      });
      then('a direct call of it still runs', () => {
        const ran = call(gate, { does: 'echo ran', path: null });
        expect(ran).toMatchObject({ exit: 0, stdout: 'ran\n' });
      });
    });
    when('[t3] the name that says whose it is can not be read', () => {
      then('it is a call, and says so', () => {
        process.env.RHACHET_MECH_HOOK = 'x';
        const ran = call(gate, { does: 'echo ran' });
        delete process.env.RHACHET_MECH_HOOK;
        expect(ran).toMatchObject({ exit: 0, stdout: 'ran\n' });
        expect(ran.said).toMatchSnapshot();
        expect(gate.getAllRecords().at(-1)).toMatchObject({
          invoked: { trigg: 'call' },
        });
      });
    });
  });
});

const LINE = 'npx rhx say.hello || true';

/** as an `rhx` on a hook's own shell line, with this process for that shell */
const callInHook = (gate: Gate, ask: Parameters<typeof call>[1]) => {
  const dir = join(gate.home, `hook.${randomUUID()}`);
  mkdirSync(dir);
  const ticks = getOneProcStartTicks({ pid: process.pid });
  writeFileSync(join(dir, 'shell'), `${process.pid} ${ticks}\n`);
  writeFileSync(join(dir, 'timedout'), '');
  const [, ...lines] = asHookDispatchManifestText({
    rules: [
      genSampleHookDispatchRule({
        event: 'PreToolUse',
        author: 'repo=.this/role=any',
        kind: 'foreign',
        command: LINE,
      }),
    ],
  }).split('\n');
  process.env.RHACHET_MECH_HOOK = [`1.00 ${dir}`, ...lines].join('\n');
  const ran = call(gate, ask);
  delete process.env.RHACHET_MECH_HOOK;
  return {
    ran,
    stopped: getFileContentOrNull({ path: join(dir, 'stopped') }),
  };
};

const REACH = { skill: HELLO, trigg: 'call', clone: null };

/** by hand, as a person would */
const quarantine = async (gate: Gate, trigg = 'call'): Promise<void> => {
  const tree = genTestMechTreeDir(gate.repo);
  await setMechQuarantineOrder(
    {
      reach: { ...REACH, trigg },
      scope: 'tree',
      reason: 'it eats the disk',
      by: { actor: null, clone: null },
      now: now(),
    },
    { tree },
  );
};
