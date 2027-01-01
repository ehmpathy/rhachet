import { ConstraintError } from 'helpful-errors';
import { addDuration, type IsoDuration, now } from 'iso-time';
import { genTempDir } from 'test-fns';

import {
  genSampleRepoWithMechs,
  type SAMPLE_MECH_FILES,
} from '@src/.test/assets/genSampleRepoWithMechs';
import type { MechInvocationRecord } from '@src/domain.objects/mech/MechInvocationRecord';
import type { MechLedgerRecord } from '@src/domain.objects/mech/MechLedgerRecord';
import { asMechTreeHash } from '@src/domain.operations/mech/tree/asMechTreeHash';
import { setMechBudgetsFile } from '@src/domain.operations/mech/budget/setMechBudgetsFile';
import { asMechGatePieces } from '@src/domain.operations/mech/invocation/gate/asMechGatePieces';
import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { asIsoDurationOfMs } from '@src/infra/time/asIsoDurationOfMs';

import {
  type ChildProcess,
  execFile,
  execFileSync,
  spawn,
} from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmdirSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { genSampleSystemdUser } from './genSampleSystemdUser';

const execFileAsync = promisify(execFile);

/** a skill of the sample repo that says naught of a budget */
export const HELLO = 'skill://repo=.this/role=any/skill=say.hello';

/** a skill of its package's role */
export const WAX = 'skill://repo=surfschool/role=surfer/skill=wax.board';

/**
 * .what = one invocation, as a test asks for it
 */
export interface MechGateAsk {
  skill?: string;
  trigg?: string;
  invoke?: string;

  /** more flags of the gate, as they are typed */
  flags?: string[];

  /** what the skill does, as bash has it */
  does: string;
  env?: Record<string, string>;

  /** a program that is given the gate's whole command, and so is its invoker */
  through?: string[];
}

/** the files a sample repo begins with, by their names */
export type SAMPLE_MECH_FILES_ASK = Partial<
  Record<keyof typeof SAMPLE_MECH_FILES, string[]>
>;

export type MechGateSaid = ReturnType<typeof asMechGatePieces> & {
  exit: number | null;
  signal: NodeJS.Signals | null;
  stdout: string;
  wall: IsoDuration;
};

/**
 * .what = a repo with mechs, and the real gate over it, in a runtime dir of its own
 * .why = the kernel does the work here, so only the kernel can say whether it was done. the one part that
 *   is ours to stand in for is the program beside the gate: it notes what the gate asked of it
 *
 * .note = its nodes are in this person's own tree, under the name of a worktree that no one else has
 */
export const genSampleMechGate = async (input: {
  slug: string;
  files: SAMPLE_MECH_FILES_ASK;

  /** this person's own systemd, where the repo has a keeper or a sum. without it, the gate finds none here */
  systemd?: ReturnType<typeof genSampleSystemdUser>;
}) => {
  const { systemd } = input;
  const repo = genSampleRepoWithMechs(input);
  const dir = genTempDir({ slug: `${input.slug}-gate` });
  const gate = join(dir, 'mech.gate');
  cpSync(join(process.cwd(), 'bin', 'mech.gate'), gate);

  // what the gate asks of its peer, a line per call
  const asked = join(dir, 'asked');
  writeFileSync(asked, '');
  const setPeer = (does: string): void =>
    writeFileSync(
      join(dir, 'run.bun.rhachet-roles.bc'),
      `#!/usr/bin/env bash\necho "$*" >> '${asked}'\ncat >> '${asked}'\n${does}\n`,
      { mode: 0o755 },
    );
  setPeer('');

  /** the real one, as `deps.sync` built it, with the same note of what it was asked */
  const setPeerReal = (): void => {
    const real = join(process.cwd(), 'bin', 'run.bun.rhachet-roles.bc');
    writeFileSync(
      join(dir, 'run.bun.rhachet-roles.bc'),
      `#!/usr/bin/env bash\necho "$*" >> '${asked}'\ntee -a '${asked}' | '${real}' "$@"\n`,
      { mode: 0o755 },
    );
  };

  // a home of its own, with a ledger that has a line already: so no one is asked to look at a new one
  const home = genTempDir({ slug: `${input.slug}-home` });
  const ledger = join(home, '.rhachet', 'ledger');
  mkdirSync(ledger, { recursive: true });
  for (const at of [now(), addDuration(now(), 'P1D')])
    writeFileSync(
      join(ledger, `${at.slice(0, 10)}.jsonl`),
      '{"kind":"seed"}\n',
    );
  const compile = async (): Promise<void> => {
    await setMechBudgetsFile({}, repo.context);
  };
  await compile();

  const runtime =
    systemd?.runtime ?? genTempDir({ slug: `${input.slug}-run` });
  const tree8 = asMechTreeHash({ path: repo.gitroot });
  const runtimeOfTree = join(runtime, 'rhachet', tree8);
  const nodes = join(getOneNodeOfUser(), 'rhachet', tree8);
  const nodesOfSlices = join(
    getOneNodeOfUser(),
    'rhachet.slice',
    `rhachet-${tree8}.slice`,
  );
  const envOfOwn = {
    ...process.env,
    XDG_RUNTIME_DIR: runtime,
    HOME: home,

    // systemctl finds this person's systemd by that address too, whatever the runtime dir has
    ...(systemd
      ? { PATH: systemd.path }
      : { DBUS_SESSION_BUS_ADDRESS: undefined }),
  };

  // a drop-in is of use only where this person's systemd looks for it
  systemd?.linkUnitsInto(home);
  const getAllLedgerRecords = (): MechLedgerRecord[] =>
    getAllNamesIn(ledger)
      .sort()
      .flatMap((name) => readFileSync(join(ledger, name), 'utf8').split('\n'))
      .filter((line) => line.length > 0)
      .flatMap((line) => [JSON.parse(line)])
      .filter((record) => record.kind !== 'seed');
  const getAllNodesHere = (): string[] => [
    ...getAllNodesIn(nodes),
    ...getAllNodesIn(nodesOfSlices),
  ];

  /** the whole command of one, for whoever is to start it */
  const asCommandOf = (
    ask: MechGateAsk,
  ): { program: string; words: string[]; env: NodeJS.ProcessEnv } => {
    const [program = gate, ...words] = [...(ask.through ?? []), gate];
    return {
      program,
      words: [
        ...words,
        'start',
        '--tree',
        repo.gitroot,
        '--skill',
        ask.skill ?? HELLO,
        '--trigg',
        ask.trigg ?? 'call',
        '--invoke',
        ask.invoke ?? '-',
        '--words',
        ...(ask.flags ?? []),
        '--',
        'bash',
        '-c',
        ask.does,
      ],
      env: { ...envOfOwn, ...ask.env },
    };
  };

  /** start one, and go on: `said` is there once the gate is over */
  const start = (
    ask: MechGateAsk,
  ): { gate: ChildProcess; said: Promise<MechGateSaid> } => {
    const began = Date.now();
    const { program, words, env } = asCommandOf(ask);
    const child = spawn(program, words, {
      cwd: repo.gitroot,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const streams: Record<'stdout' | 'stderr', Buffer[]> = {
      stdout: [],
      stderr: [],
    };
    child.stdout.on('data', (part: Buffer) => streams.stdout.push(part));
    child.stderr.on('data', (part: Buffer) => streams.stderr.push(part));
    const said = new Promise<MechGateSaid>((done, fail) => {
      child.on('error', fail);
      child.on('close', (exit, signal) =>
        done({
          ...asMechGatePieces({ stderr: Buffer.concat(streams.stderr) }),
          exit,
          signal,
          stdout: Buffer.concat(streams.stdout).toString('utf8'),
          wall: asIsoDurationOfMs({ ms: Date.now() - began }),
        }),
      );
    });
    return { gate: child, said };
  };

  /** a hook, as the dispatcher runs one: its shell is asleep on a pipe, `go`, and the gate joins it from outside */
  const joinHook = (
    ask: MechGateAsk & {
      /** what its shell does before it is asleep, as bash has it */
      first?: string;
    },
  ) => {
    const began = Date.now();
    const env = { ...envOfOwn, ...ask.env };
    const go = join(genTempDir({ slug: `${input.slug}-pipes` }), 'go');
    execFileSync(gate, ['pipes', go]);
    const shell = spawn(
      'bash',
      [
        '-c',
        'eval "$3"; read -r word by <> "$0"; case "$word" in go) eval "$1" ;; fence) exec "$2" fence --by "$by" -- bash -c "$1" ;; keep) exec "$2" keep --as "$by" -- bash -c "$1" ;; esac',
        go,
        ask.does,
        gate,
        ask.first ?? '',
      ],
      { cwd: repo.gitroot, env, stdio: ['ignore', 'pipe', 'ignore'] },
    );
    const child = spawn(
      gate,
      [
        'join',
        '--tree',
        repo.gitroot,
        '--skill',
        ask.skill ?? HELLO,
        '--trigg',
        ask.trigg ?? 'hook://brain.onStop',
        '--invoke',
        ask.invoke ?? '-',
        '--say',
        '3',
        '--verdict',
        '4',
        '--pid',
        String(shell.pid),
        '--go',
        go,
        ...(ask.flags ?? []),
      ],
      { env, stdio: ['pipe', 'ignore', 'ignore', 'pipe', 'pipe'] },
    );
    const stdout: Buffer[] = [];
    shell.stdout.on('data', (part: Buffer) => stdout.push(part));
    const shellOver = new Promise<{
      exit: number | null;
      signal: NodeJS.Signals | null;
    }>((done) => shell.on('exit', (exit, signal) => done({ exit, signal })));
    let verdicts = '';
    child.stdio[4]?.on('data', (part: Buffer) => {
      verdicts += part.toString('utf8');

      // only a parent can read an exit code, and its gate asks for that
      if (verdicts.endsWith('ended\n'))
        void shellOver.then(({ exit }) => child.stdin?.end(`${exit}\n`));
    });
    const said = new Promise<{
      verdicts: string[];
      stdout: string;
      gateExit: number | null;
      wall: IsoDuration;
    }>((done, fail) => {
      child.on('error', fail);
      child.on('close', (gateExit) =>
        done({
          verdicts: verdicts.split('\n').filter((word) => word.length > 0),
          stdout: Buffer.concat(stdout).toString('utf8'),
          gateExit,
          wall: asIsoDurationOfMs({ ms: Date.now() - began }),
        }),
      );
    });
    return { gate: child, shell, go, shellOver, said };
  };

  const asRoomArgsOf = (ask: {
    skill: string;
    trigg: string;
    role: string;
  }): string[] => [
    'room',
    '--tree',
    repo.gitroot,
    '--skill',
    ask.skill,
    '--trigg',
    ask.trigg,
    '--role',
    ask.role,
  ];
  const asRoomOfText = (input: {
    text: string;
  }): Record<'repo' | 'role' | 'skill', string> => {
    const [ofRepo = '', ofRole = '', ofSkill = ''] = input.text
      .split('\n')
      .flatMap((line) => [line.split('\t')[1] ?? '']);
    return { repo: ofRepo, role: ofRole, skill: ofSkill };
  };

  return {
    repo,

    /** the path of the gate itself, for a skill that calls a skill */
    gate,
    compile,
    asCommandOf,
    start,
    joinHook,
    invoke: (ask: MechGateAsk): Promise<MechGateSaid> => start(ask).said,

    /** what is free at each width, as a sock's wake asks it */
    getRoom: (ask: {
      skill: string;
      trigg: string;
      role: string;
    }): Record<'repo' | 'role' | 'skill', string> =>
      asRoomOfText({
        text: execFileSync(gate, asRoomArgsOf(ask), {
          env: envOfOwn,
        }).toString('utf8'),
      }),

    /** the same, with no wait of the event loop: for a test that has a terminal live */
    getRoomAsync: async (ask: {
      skill: string;
      trigg: string;
      role: string;
    }): Promise<Record<'repo' | 'role' | 'skill', string>> =>
      asRoomOfText({
        text: (
          await execFileAsync(gate, asRoomArgsOf(ask), { env: envOfOwn })
        ).stdout,
      }),

    /** send one to the gate alone, where another program is between it and the test */
    signalGateOf: (invoker: ChildProcess, signal: NodeJS.Signals): void => {
      const children = readFileSync(
        `/proc/${invoker.pid}/task/${invoker.pid}/children`,
        'utf8',
      );
      for (const pid of children.split(' '))
        if (pid) process.kill(Number(pid), signal);
    },

    /** what it asked of rhachet's other program, and with which jobs */
    getAsked: (): string[] =>
      readFileSync(asked, 'utf8')
        .split('\n')
        .filter((line) => line.length > 0),

    /** what that program does with a job, beside its note of it */
    setPeer,
    setPeerReal,
    home,
    ledger,

    /** the env of each program of ours that a test runs for this repo */
    env: envOfOwn,

    /** each record of an invocation in the ledger, the oldest first */
    getAllRecords: (): MechInvocationRecord[] =>
      getAllLedgerRecords().flatMap((record) =>
        record.kind === 'invocation' ? [record] : [],
      ),

    /** each record there of any kind, the oldest first */
    getAllLedgerRecords,

    /** the line that the gate left for a settler to write */
    getAllRecordsOwed: (): MechInvocationRecord[] =>
      getAllNamesIn(join(runtimeOfTree, 'invocations')).flatMap((name) =>
        readFileSync(join(runtimeOfTree, 'invocations', name), 'utf8')
          .split('\n')
          .filter((line) => line.startsWith('record\t'))
          .flatMap((line) => [
            JSON.parse(decodeURIComponent(line.slice('record\t'.length))),
          ]),
      ),

    /** the files of invocations that aren't settled */
    getAllFiles: (): string[] =>
      getAllNamesIn(join(runtimeOfTree, 'invocations')),

    /** the nodes of invocations that are there still */
    getAllNodes: (): string[] =>
      getAllNodesHere().filter((node) => /\/[0-9a-f]{8}-\d+-\d+$/.test(node)),

    /** the pids in any node of this repo */
    getAllPids: (): number[] =>
      getAllNodesHere().flatMap((node) =>
        Array.from(
          // a gate may take a node away between the two
          (getFileContentOrNull({ path: join(node, 'cgroup.procs') }) ?? '')
            .split('\n')
            .filter((line) => line.length > 0),
          Number,
        ),
      ),
    nodes,
    nodesOfSlices,
    tree8,
    runtimeOfTree,

    /** end what is left, and take its nodes away */
    teardown: (): void => {
      if (existsSync(nodesOfSlices))
        writeFileSync(join(nodesOfSlices, 'cgroup.kill'), '1');
      systemd?.teardown([tree8]);
      if (!existsSync(nodes)) return;
      writeFileSync(join(nodes, 'cgroup.kill'), '1');
      const all = getAllNodesIn(nodes).reverse();
      for (const node of all)
        for (let tries = 0; tries < 200; tries++) {
          try {
            rmdirSync(node);
            break;
          } catch (error) {
            const code = asErrnoCode({ error });
            if (code === 'ENOENT') break;
            if (code !== 'EBUSY') throw error;

            // the kernel is at its last process still
            Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5);
          }
        }
    },
  };
};

/**
 * .what = the node of this person's own service, as systemd hands it over
 */
const getOneNodeOfUser = (): string => {
  const [, path = ''] = /^0::(.*)$/m.exec(
    readFileSync('/proc/self/cgroup', 'utf8'),
  ) ?? [''];
  const [base] = /^.*\/user@\d+\.service/.exec(path) ?? [];
  if (!base)
    throw new ConstraintError(
      'this process is below no user manager, so the gate can make no node',
      {
        path,
        hint: 'run it where `systemctl --user` answers: loginctl enable-linger',
      },
    );
  return join('/sys/fs/cgroup', base);
};

/** a node and each one below it, from the top down */
const getAllNodesIn = (node: string): string[] => {
  if (!existsSync(node)) return [];
  const below = readdirSync(node, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? getAllNodesIn(join(node, entry.name)) : [],
  );
  return [node, ...below];
};

const getAllNamesIn = (dir: string): string[] =>
  existsSync(dir) ? readdirSync(dir) : [];
