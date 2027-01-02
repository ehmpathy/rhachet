import { MalfunctionError } from 'helpful-errors';
import { asIsoTimeStamp } from 'iso-time';

import { genTempDirPhysical } from '@src/.test/infra/genTempDirPhysical';
import { setRhachetLinkedInto } from '@src/.test/infra/setRhachetLinkedInto';
import { MECH_CACHE_DIR } from '@src/domain.objects/mech/MECH_CACHE_DIR';
import { asMechTreeHash } from '@src/domain.operations/mech/tree/asMechTreeHash';
import { genMechTreeDir } from '@src/domain.operations/mech/tree/genMechTreeDir';
import { delCgroupNodesPlain } from '@src/infra/cgroup/delCgroupNodesPlain';
import { getOneCgroupDelegated } from '@src/infra/cgroup/getOneCgroupDelegated';

import { spawn, spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

import { delDirAmidWrites } from './delDirAmidWrites';
import {
  asEnvWithoutCloneIdentity,
  asSnapshotSafe,
} from './invokeRhachetCliBinary';

/** the package that knows how to give claude its hooks */
const BRAIN = 'rhachet-brains-anthropic';
const ROLE = join('.agent', 'repo=.this', 'role=any');

/** by the link that claude itself takes, since an actors.yml may make any actor the ambient one */
const SETTINGS = join('.claude', 'settings.of.repo.json');

/** the length of `cron://P1W`, whose own ticks are a week apart: no test meets one by chance, and moves it by hand */
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** a link makes a role's dirs readonly, and a temp dir with such a one in it can't be removed */
const setPackagesWritable = (nodeModules: string): void => {
  const setWritable = (dir: string): void => {
    chmodSync(dir, 0o755);
    for (const entry of readdirSync(dir, { withFileTypes: true }))
      if (entry.isDirectory()) setWritable(join(dir, entry.name));
  };
  for (const name of readdirSync(nodeModules)) {
    const roles = join(nodeModules, name, 'roles');
    if (name.includes('rhachet-roles-surfschool') && existsSync(roles))
      setWritable(roles);
  }
};

/** how a command ended, and what it said */
export interface CliSaid {
  exit: number | null;
  stdout: string;
  stderr: string;
}

/**
 * run it to its end, with those words on its stdin
 *
 * .note = it leads a process group of its own, and says the pid, so the caller ends whatever it left, and no one else
 */
const execToEnd = (input: {
  program: string;
  args: string[];
  cwd: string;
  env: NodeJS.ProcessEnv;
  stdin: string;
  own: (pid: number) => void;
}): Promise<CliSaid> =>
  new Promise((done, fail) => {
    const child = spawn(input.program, input.args, {
      cwd: input.cwd,
      env: input.env,
      detached: true,
    });
    if (child.pid !== undefined) input.own(child.pid);
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    child.stdout.on('data', (part: Buffer) => stdout.push(part));
    child.stderr.on('data', (part: Buffer) => stderr.push(part));
    child.once('error', fail);
    child.once('close', (exit) =>
      done({
        exit,
        stdout: Buffer.concat(stdout).toString('utf8'),
        stderr: Buffer.concat(stderr).toString('utf8'),
      }),
    );
    child.stdin.end(input.stdin);
  });

/**
 * .what = a repo as a person has it: one role of its own, its skills, its `mech.yml`, and rhachet installed
 * .why = these journeys are judged by what a person types and reads, on the real gate and the real kernel, so the
 *   one way in is the built cli
 *
 * .note = its home, and so its ledger, is its own; a second worktree of the same person takes the first one's
 * .note = `put` writes a file anew, as an edit would
 * .note = a cron's or a sock's wake is a child of systemd, so it has none of the test's env. a drop-in for this
 *   worktree's own units gives it the same home, and so the same ledger
 */
export const genTestRepoOfMechs = (input: {
  slug: string;
  skills: Record<string, string>;
  mech: string[];
  home?: string;

  /** the cpus that each `rhx` here is kept to, as `0,1`; any, where left out */
  cpus?: string;
}) => {
  const gitroot = genTempDirPhysical({ slug: input.slug, git: true });
  const home =
    input.home ?? genTempDirPhysical({ slug: `${input.slug}-home` });
  const put = (path: string, lines: string[]): void =>
    writeFileSync(join(gitroot, path), `${lines.join('\n')}\n`);
  const putSkill = (slug: string, does: string, role = ROLE): void =>
    writeFileSync(
      join(gitroot, role, 'skills', `${slug}.sh`),
      `#!/usr/bin/env bash\n${does}\n`,
      { mode: 0o755 },
    );
  const putRole = (
    role: string,
    of: { skills: Record<string, string>; mech: string[] },
  ): void => {
    mkdirSync(join(gitroot, role, 'skills'), { recursive: true });
    for (const [slug, does] of Object.entries(of.skills))
      putSkill(slug, does, role);
    put(join(role, 'mech.yml'), of.mech);

    // a role of a repo's own is live only once it has one
    put(join(role, 'boot.yml'), [
      'budget:',
      '  tokens: 5_000',
      'always:',
      '  skills:',
      '    ref:',
      '      - skills/*.sh',
    ]);
  };

  put('package.json', [
    JSON.stringify({ name: 'surfshop', devDependencies: { [BRAIN]: '*' } }),
  ]);
  putRole(ROLE, input);
  setRhachetLinkedInto({ cwd: gitroot });
  symlinkSync(
    join(process.cwd(), 'node_modules', BRAIN),
    join(gitroot, 'node_modules', BRAIN),
  );

  // systemd looks for units, and docker for its config, in the real home alone
  const homeReal = homedir();
  const units = join(homeReal, '.config', 'systemd', 'user');
  const unitsOfHome = join(home, '.config', 'systemd', 'user');
  if (!existsSync(unitsOfHome)) {
    mkdirSync(units, { recursive: true });
    mkdirSync(join(unitsOfHome, '..'), { recursive: true });
    symlinkSync(units, unitsOfHome);
  }

  const env: NodeJS.ProcessEnv = {
    ...asEnvWithoutCloneIdentity(process.env),
    HOME: home,
    DOCKER_CONFIG: process.env['DOCKER_CONFIG'] ?? join(homeReal, '.docker'),
    NO_COLOR: '1',

    // node says on stderr that the two are at odds, where a jest was given this one
    FORCE_COLOR: undefined,
  };

  // what this worktree's own units wake has the test's home. systemd reads a drop-in by the part of a name up to
  // a dash, so these two are for each cron and each sock of this worktree, and for no one else's
  const prefix = `rhachet-${asMechTreeHash({ path: gitroot })}`;
  const dockerHost = process.env['DOCKER_HOST'];
  if (/^ {2}(cron|sock):/m.test(input.mech.join('\n')))
    for (const dir of [`${prefix}-.service.d`, `${prefix}-@.service.d`]) {
      mkdirSync(join(units, dir), { recursive: true });
      writeFileSync(
        join(units, dir, 'home.conf'),
        [
          // a test wakes one cron more often by hand than systemd lets a unit start in 10 s
          '[Unit]',
          'StartLimitIntervalSec=0',
          '',
          '[Service]',
          `Environment=HOME=${home}`,
          `Environment=DOCKER_CONFIG=${env['DOCKER_CONFIG']}`,
          ...(dockerHost ? [`Environment=DOCKER_HOST=${dockerHost}`] : []),
          '',
        ].join('\n'),
      );
    }

  /** each unit's file of this worktree's crons and socks */
  const getAllUnits = (): string[] =>
    readdirSync(units)
      .filter(
        (name) =>
          name.startsWith(`${prefix}-`) &&
          /\.(timer|socket|service)$/.test(name),
      )
      .sort();

  /**
   * a wake of a cron, by the very unit its timer starts, with its last tick so many periods ago
   *
   * .note = for a long period alone: its own timer comes at a midnight, and not as a test runs
   */
  const wakeWeekly = (of: {
    weeks: number;
    wait: 'till-it-ends' | 'naught';
    skill?: string;

    /** its period, `P1W` where left out */
    period?: 'P1W' | 'P1D';
  }): void => {
    const timers = getAllUnits().filter((name) => {
      if (!name.endsWith('.timer')) return false;
      const text = readFileSync(join(units, name), 'utf8');
      return (
        text.includes(`\nAddress=cron://${of.period ?? 'P1W'}\n`) &&
        text.includes(`skill=${of.skill ?? ''}`)
      );
    });
    const [timer, ...others] = timers;
    if (!timer || others.length > 0)
      throw new MalfunctionError('not one cron of that period is installed', {
        timers,
      });
    const unit = timer.replace(/\.timer$/, '');
    const last = asIsoTimeStamp(new Date(Date.now() - of.weeks * WEEK_MS));
    mkdirSync(join(gitroot, MECH_CACHE_DIR, 'ticks'), { recursive: true });
    put(join(MECH_CACHE_DIR, 'ticks', unit.slice(prefix.length + 1)), [last]);
    const { status, stderr } = spawnSync(
      'systemctl',
      [
        ...['--user', 'start'],
        ...(of.wait === 'naught' ? ['--no-block'] : []),
        `${unit}.service`,
      ],
      { env: process.env },
    );
    if (status !== 0)
      throw new MalfunctionError('its wake went badly', {
        stderr: stderr.toString('utf8'),
      });
  };

  /** each process that has this worktree in its words */
  const getAllAlive = (): { pid: number; words: string }[] =>
    readdirSync('/proc').flatMap((pid) => {
      if (!/^\d+$/.test(pid)) return [];
      try {
        const words = readFileSync(`/proc/${pid}/cmdline`, 'utf8');
        return words.includes(gitroot)
          ? [{ pid: Number(pid), words: words.split('\0').join(' ') }]
          : [];
      } catch {
        // it ended between the two reads
        return [];
      }
    });

  /** each of those, by its words */
  const getAllProcesses = (): string[] =>
    getAllAlive().flatMap(({ words }) => [words]);

  /** the leader of each process group that a call of this repo began, and so is ours to end */
  const owned: number[] = [];
  const own = (pid: number): void => {
    owned.push(pid);
  };

  /** end the group of each call this repo made; the rest of what lives here is in its slice and units, which teardown ends */
  const endAllOwned = (): void => {
    for (const pid of owned)
      try {
        process.kill(-pid, 'SIGKILL');
      } catch {
        // it ended by itself
      }
  };

  /** call it as a person does: `rhx <args>` */
  const rhx = (args: string[], stdin = ''): Promise<CliSaid> => {
    const [program = '', ...words] = [
      ...(input.cpus ? ['taskset', '-c', input.cpus] : []),
      join(gitroot, 'node_modules', '.bin', 'rhx'),
      ...args,
    ];
    return execToEnd({
      program,
      args: words,
      cwd: gitroot,
      env,
      stdin,
      own,
    });
  };

  /** every record of this home's ledger, in the order they were written */
  const getAllRecords = (): Record<string, unknown>[] => {
    const dir = join(home, '.rhachet', 'ledger');
    if (!existsSync(dir)) return [];
    return readdirSync(dir)
      .filter((name) => name.endsWith('.jsonl'))
      .sort()
      .flatMap((name) => readFileSync(join(dir, name), 'utf8').split('\n'))
      .filter((line) => line.length > 0)
      .flatMap((line) => [JSON.parse(line)]);
  };

  /** fire one event, by each command that `rhx init` gave claude for it */
  const fire = async (
    event: string,
    payload: Record<string, unknown> = {},
  ): Promise<CliSaid> => {
    const settings: {
      hooks?: Record<string, { hooks: { command: string }[] }[]>;
    } = JSON.parse(readFileSync(join(gitroot, SETTINGS), 'utf8'));
    const commands = (settings.hooks?.[event] ?? []).flatMap((group) =>
      group.hooks.flatMap((hook) => [hook.command]),
    );
    const [command, ...others] = commands;
    if (!command || others.length > 0)
      throw new MalfunctionError('an event has one command, and no more', {
        event,
        commands,
      });
    return execToEnd({
      program: 'bash',
      args: ['-c', command],
      cwd: gitroot,
      env: {
        ...env,
        CLAUDE_PROJECT_DIR: gitroot,
        CLAUDE_CONFIG_DIR: join(gitroot, SETTINGS, '..'),
      },
      own,
      stdin: JSON.stringify({
        hook_event_name: event,
        tool_name: 'Bash',
        tool_input: { command: 'pwd' },
        cwd: gitroot,
        ...payload,
      }),
    });
  };

  return {
    gitroot,
    home,

    /** what each `rhx` here is called with; a test may put a brain of its own on its `PATH` */
    env,
    put,
    putSkill,
    putRole,
    putMech: (lines: string[]): void => put(join(ROLE, 'mech.yml'), lines),

    /** a file's words, and none where it isn't there */
    read: (path: string): string =>
      existsSync(join(gitroot, path))
        ? readFileSync(join(gitroot, path), 'utf8')
        : '',
    rhx,
    fire,
    getAllRecords,
    getAllUnits,
    wakeWeekly,
    getAllProcesses,

    /** what it said, with each path, each time, and each measured figure out of it */
    asPlain: (text: string): string =>
      asSnapshotSafe(
        text.split(gitroot).join('<tree>').split(home).join('<home>'),
      )
        .replace(/rhachet(-[0-9a-f]{8})+\.slice/g, '<box>.slice')
        .replace(/· up \d[\dhms. ]*(?= ·)/g, '· up <age>')
        .replace(/cpu CORE [\d.]+ of/g, 'cpu CORE <rate> of')

        // a limit is told with no unit where what is used has the same one, so how much is used would change the words
        .replace(/ram ([KMG]iB) [\d.]+ of (?=\d)/g, 'ram <size> of $1 ')
        .replace(/ram [KMG]iB [\d.]+ of/g, 'ram <size> of')
        .replace(/taken = ([KM]iB) [\d.]+ of (?=\d)/g, 'taken = <size> of $1 ')
        .replace(/depth TASK \d+ of/g, 'depth TASK <count> of')
        .replace(/([·,]) [\dhms. ]+ ago/g, '$1 <age> ago')
        .replace(/alive since [^,\n]+, \d[\dhms. ]*/g, 'alive since <when>, <age>')
        .replace(/\b[\d.]+s of time/g, '<span> of time')
        .replace(/back to \d{4}-\d\d-\d\d/g, 'back to <day>')
        .replace(/ledger\/\d{4}-\d\d-\d\d\.jsonl/g, 'ledger/<day>.jsonl')
        .replace(/measured [\d.]+s/g, 'measured <span>')
        .replace(/measured [KMG]iB [\d.]+/g, 'measured <size>')
        .replace(/at [\d.]+s of wall/g, 'at <span> of wall')
        .replace(/killed = \d+ at once/g, 'killed = <count> at once')
        .replace(/orphan = pid \d+/g, 'orphan = pid <pid>')
        .replace(/· wall [\d.]+m?s\b/g, '· wall <span>')
        .replace(/taken = [KM]?i?B [\d.]+ of/g, 'taken = <size> of')
        .replace(/--invocation [0-9a-f]{8}(-\d+)+/g, '--invocation <slug>')
        .replace(/(?<=@:)[0-9a-f]{8}(-[0-9a-f-]{27})?\b/g, '<serial>')
        .replace(/cpu share = .*/g, 'cpu share = <how it was paced>')
        .replace(/.*fork: (?:retry: )?Resource temporarily.*\n/g, ''),

    /**
     * what stands in the runtime dir for this worktree goes with it, and so do its slices and its units
     *
     * .note = a timer or a socket is stopped before its file goes, or it would wake for naught till a logout
     */
    teardown: (): void => {
      setPackagesWritable(join(gitroot, 'node_modules'));
      const tree = genMechTreeDir({ gitroot });
      if (!tree) return;
      const files = readdirSync(units).filter((name) =>
        new RegExp(`^${prefix}[.-]`).test(name),
      );
      const systemctl = (...args: string[]) =>
        spawnSync('systemctl', ['--user', ...args], { env: process.env });
      if (getAllUnits().length > 0) {
        systemctl('stop', `${prefix}-*.timer`, `${prefix}-*.socket`);
        systemctl('kill', '--signal=KILL', `${prefix}-*.service`);
        systemctl('stop', `${prefix}-*.service`);
      }

      // whoever is alive here would write into the dir as it goes, so they end first
      systemctl('kill', '--signal=KILL', `${prefix}.slice`);
      systemctl('stop', `${prefix}.slice`);
      endAllOwned();

      // its nodes go with the dir that says whose they are: with that alone gone, no init would ever find them
      const { root } = getOneCgroupDelegated({ pid: process.pid });
      const node = root && join(root, 'rhachet', asMechTreeHash({ path: gitroot }));
      if (node && existsSync(node)) writeFileSync(join(node, 'cgroup.kill'), '1');
      delDirAmidWrites({ dir: tree.dir });
      if (node) delCgroupNodesPlain({ node });
      if (files.length === 0) return;
      const stamps = join(homeReal, '.local', 'share', 'systemd', 'timers');
      for (const name of files) {
        rmSync(join(units, name), { recursive: true, force: true });
        for (const target of ['timers', 'sockets'])
          rmSync(join(units, `${target}.target.wants`, name), { force: true });
        rmSync(join(stamps, `stamp-${name}`), { force: true });
      }
      systemctl('daemon-reload');
    },
  };
};
