import { genTempDirPhysical } from '@src/.test/infra/genTempDirPhysical';
import { setRhachetLinkedInto } from '@src/.test/infra/setRhachetLinkedInto';
import { genMechTreeDir } from '@src/domain.operations/mech/invocation/genMechTreeDir';

import { spawn } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

import {
  asEnvWithoutCloneIdentity,
  asSnapshotSafe,
} from './invokeRhachetCliBinary';

/** the package that knows how to give claude its hooks */
const BRAIN = 'rhachet-brains-anthropic';
const ROLE = join('.agent', 'repo=.this', 'role=any');
const SETTINGS = join(
  '.agent/.actors/actor.via.repo=ambient/brain/.claude',
  'settings.of.repo.json',
);

/** how a command ended, and what it said */
export interface CliSaid {
  exit: number | null;
  stdout: string;
  stderr: string;
}

/** run it to its end, with those words on its stdin */
const execToEnd = (input: {
  program: string;
  args: string[];
  cwd: string;
  env: NodeJS.ProcessEnv;
  stdin: string;
}): Promise<CliSaid> =>
  new Promise((done, fail) => {
    const child = spawn(input.program, input.args, {
      cwd: input.cwd,
      env: input.env,
    });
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
 */
export const genTestRepoOfMechs = (input: {
  slug: string;
  skills: Record<string, string>;
  mech: string[];
  home?: string;
}) => {
  const gitroot = genTempDirPhysical({ slug: input.slug, git: true });
  const home =
    input.home ?? genTempDirPhysical({ slug: `${input.slug}-home` });
  const put = (path: string, lines: string[]): void =>
    writeFileSync(join(gitroot, path), `${lines.join('\n')}\n`);
  const putSkill = (slug: string, does: string): void =>
    writeFileSync(
      join(gitroot, ROLE, 'skills', `${slug}.sh`),
      `#!/usr/bin/env bash\n${does}\n`,
      { mode: 0o755 },
    );

  put('package.json', [
    JSON.stringify({ name: 'surfshop', devDependencies: { [BRAIN]: '*' } }),
  ]);
  mkdirSync(join(gitroot, ROLE, 'skills'), { recursive: true });
  for (const [slug, does] of Object.entries(input.skills)) putSkill(slug, does);
  put(join(ROLE, 'mech.yml'), input.mech);
  setRhachetLinkedInto({ cwd: gitroot });
  symlinkSync(
    join(process.cwd(), 'node_modules', BRAIN),
    join(gitroot, 'node_modules', BRAIN),
  );

  const env: NodeJS.ProcessEnv = {
    ...asEnvWithoutCloneIdentity(process.env),
    HOME: home,
    NO_COLOR: '1',
  };

  /** call it as a person does: `rhx <args>` */
  const rhx = (args: string[], stdin = ''): Promise<CliSaid> =>
    execToEnd({
      program: join(gitroot, 'node_modules', '.bin', 'rhx'),
      args,
      cwd: gitroot,
      env,
      stdin,
    });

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
      throw new Error(`${event} has ${commands.length} commands, and not one`);
    return execToEnd({
      program: 'bash',
      args: ['-c', command],
      cwd: gitroot,
      env: {
        ...env,
        CLAUDE_PROJECT_DIR: gitroot,
        CLAUDE_CONFIG_DIR: join(gitroot, SETTINGS, '..'),
      },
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
    put,
    putSkill,
    putMech: (lines: string[]): void => put(join(ROLE, 'mech.yml'), lines),
    rhx,
    fire,
    getAllRecords,

    /** what it said, with each path, each time, and each measured figure out of it */
    asPlain: (text: string): string =>
      asSnapshotSafe(
        text.split(gitroot).join('<tree>').split(home).join('<home>'),
      )
        .replace(/([·,]) [\dhms. ]+ ago/g, '$1 <age> ago')
        .replace(/\b[\d.]+s of time/g, '<span> of time')
        .replace(/back to \d{4}-\d\d-\d\d/g, 'back to <day>')
        .replace(/measured [\d.]+s/g, 'measured <span>')
        .replace(/measured [KMG]iB [\d.]+/g, 'measured <size>')
        .replace(/at [\d.]+s of wall/g, 'at <span> of wall')
        .replace(/killed = \d+ at once/g, 'killed = <count> at once')
        .replace(/orphan = pid \d+/g, 'orphan = pid <pid>')
        .replace(/cpu share = .*/g, 'cpu share = <how it was paced>')
        .replace(/.*fork: (?:retry: )?Resource temporarily.*\n/g, ''),

    /** what stands in the runtime dir for this worktree goes with it */
    teardown: (): void => {
      const tree = genMechTreeDir({ gitroot });
      if (tree) rmSync(tree.dir, { recursive: true, force: true });
    },
  };
};
