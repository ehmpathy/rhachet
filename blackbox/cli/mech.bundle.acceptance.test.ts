import { spawnSync } from 'node:child_process';
import {
  accessSync,
  constants,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

import { MalfunctionError } from 'helpful-errors';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { asSnapshotSafe } from '@/blackbox/.test/infra/invokeRhachetCliBinary';

const ROOT_OF_RHACHET = join(__dirname, '../..');

// a pack of some 250 MB, then a real install of it and its dependencies
jest.setTimeout(300_000);

/** run it, and take no exit but 0 for an answer */
const execOrThrow = (input: {
  program: string;
  args: string[];
  cwd: string;
}): string => {
  const ran = spawnSync(input.program, input.args, {
    cwd: input.cwd,
    env: { ...process.env, CI: 'true' },
    maxBuffer: 64 * 1024 * 1024,
  });
  if (ran.status !== 0)
    throw new MalfunctionError(`${input.program} failed`, {
      args: input.args,
      status: ran.status,
      stdout: String(ran.stdout),
      stderr: String(ran.stderr),
      cause: ran.error,
    });
  return ran.stdout.toString('utf8');
};

/**
 * .what = a new repo that installed rhachet from the tarball that a publish would send
 * .why = each other test runs rhachet from this checkout, where the gate is there because we built it. a
 *   consumer has what `files` names, as a package manager unpacks it, and no more
 *
 * .note = its scripts are off: `prepare` would build this repo anew, and an install needs none of them
 */
const genRepoOfConsumer = (): {
  bin: string;
  packed: string[];
  invoke: (args: string[]) => {
    exit: number | null;
    stdout: string;
    stderr: string;
  };
} => {
  const packDir = genTempDir({ slug: 'mech-bundle-pack' });
  execOrThrow({
    program: 'pnpm',
    args: [
      '--config.ignore-scripts=true',
      'pack',
      '--pack-destination',
      packDir,
    ],
    cwd: ROOT_OF_RHACHET,
  });
  const [tarball = ''] = readdirSync(packDir).filter((name) =>
    name.endsWith('.tgz'),
  );
  const packed = execOrThrow({
    program: 'tar',
    args: ['-tzf', join(packDir, tarball)],
    cwd: packDir,
  }).split('\n');

  const gitroot = realpathSync(genTempDir({ slug: 'mech-bundle-repo' }));
  execOrThrow({ program: 'git', args: ['init'], cwd: gitroot });
  writeFileSync(join(gitroot, 'package.json'), '{"name":"surfshop"}\n');

  // its path is part of a file name in pnpm's cache, so it has to be a short one. and the cache is this
  // test's own: each run would leave a whole rhachet in the one of whoever runs it
  renameSync(join(packDir, tarball), join(gitroot, 'rhachet.tgz'));
  execOrThrow({
    program: 'pnpm',
    args: [
      'add',
      './rhachet.tgz',
      `--config.store-dir=${join(gitroot, '.pnpm')}`,
      '--ignore-scripts',
      '--ignore-workspace',
      '--prefer-offline',
    ],
    cwd: gitroot,
  });

  // one role of its own, with a skill that ends by itself and one that would not for a minute
  const role = join(gitroot, '.agent', 'repo=.this', 'role=any');
  const setSkill = (slug: string, does: string): void =>
    writeFileSync(
      join(role, 'skills', `${slug}.sh`),
      `#!/usr/bin/env bash\n${does}\n`,
      { mode: 0o755 },
    );
  mkdirSync(join(role, 'skills'), { recursive: true });
  setSkill('say.hello', 'echo hello');
  setSkill('wait.for.swell', 'echo afloat\nsleep 60');
  writeFileSync(
    join(role, 'mech.yml'),
    [
      'skills:',
      '  say.hello: { budget: { time: { wall: PT30S } } }',
      '  wait.for.swell: { budget: { time: { wall: PT1S } } }',
      '',
    ].join('\n'),
  );

  const env = {
    ...process.env,
    HOME: genTempDir({ slug: 'mech-bundle-home' }),
    XDG_RUNTIME_DIR: genTempDir({ slug: 'mech-bundle-run' }),
  };
  return {
    bin: join(realpathSync(join(gitroot, 'node_modules', 'rhachet')), 'bin'),
    packed,
    invoke: (args) => {
      const rhx = join(gitroot, 'node_modules', '.bin', 'rhx');
      const ran = spawnSync(rhx, args, { cwd: gitroot, env });
      return {
        exit: ran.status,
        stdout: String(ran.stdout),
        stderr: String(ran.stderr),
      };
    },
  };
};

describe('mech.bundle.acceptance', () => {
  const repo = useBeforeAll(async () => genRepoOfConsumer());

  given('[case1] a new repo that installed what a publish sends', () => {
    when('[t0] the package is looked at', () => {
      then('the gate is in it, beside each program that calls it', () => {
        for (const name of [
          'mech.gate',
          'mech.refuse.sh',
          'mech.refuse/systemd-run',
          'hooks.dispatch.sh',
          'hooks.dispatch/gates.sh',
          'run.bun.rhachet-run.bc',
          'run.bun.rhachet-roles.bc',
        ])
          expect(repo.packed).toContain(`package/bin/${name}`);
      });
      then('no rust source is sent with it', () => {
        expect(
          repo.packed.filter((path) => /\.rs$|cargo/i.test(path)),
        ).toEqual([]);
      });
      then('once installed, each of its programs can be run', () => {
        for (const name of [
          'mech.gate',
          'mech.refuse/systemd-run',
          'run.bun',
          'run.jit',
          'run.bun.rhachet-run.bc',
          'run.bun.rhachet-roles.bc',
        ])
          accessSync(join(repo.bin, name), constants.X_OK);
      });
      then('the gate needs no library of the box it lands on', () => {
        const bytes = readFileSync(join(repo.bin, 'mech.gate'));
        expect(bytes.subarray(1, 4).toString('latin1')).toEqual('ELF');

        // a program that needs one has a segment of kind 3, which names who is to load it
        const from = Number(bytes.readBigUInt64LE(32));
        const size = bytes.readUInt16LE(54);
        const kinds = Array.from({ length: bytes.readUInt16LE(56) }, (_, i) =>
          bytes.readUInt32LE(from + i * size),
        );
        expect(kinds).toContain(1);
        expect(kinds).not.toContain(3);
      });
    });

    when('[t1] a skill within its budget is run', () => {
      const ran = useBeforeAll(async () => repo.invoke(['say.hello']));

      then('it ends as itself, and no word is said of a budget', () => {
        expect(ran.exit).toEqual(0);
        expect(ran.stdout).toContain('hello\n');
        expect(ran.stderr).toEqual('');
      });
    });

    when('[t2] a skill goes on past its budget', () => {
      const ran = useBeforeAll(async () => repo.invoke(['wait.for.swell']));

      then('the gate that was installed ends it: 201', () => {
        expect(ran.stdout).toContain('afloat\n');
        expect(ran.exit).toEqual(201);
      });
      then('it says which budget, and whose', () => {
        expect(ran.stderr).toContain('time.wall');
        expect(ran.stderr).toContain('wait.for.swell');
        expect(ran.stderr).not.toContain('unwatched');
      });
    });
  });

  given('[case2] an install whose gate this box cannot use', () => {
    /**
     * .mock = the gate of this install, as one of another cpu, one that fails, or none
     * .why = a box has one kind of cpu, and a clean install has a gate that runs
     * .real = [case1], the gate as the bundle ships it
     *
     * .note = a package manager may link a file to its cache, so the old one is taken away, and never written into
     */
    const setGateInstead = (content: Buffer | string | null): void => {
      rmSync(join(repo.bin, 'mech.gate'), { force: true });
      if (content !== null)
        writeFileSync(join(repo.bin, 'mech.gate'), content, { mode: 0o755 });
    };

    when('[t0] it was built for another kind of cpu', () => {
      const ran = useBeforeAll(async () => {
        // the gate, with arm64 as the cpu that its head names
        const other = Buffer.from(readFileSync(join(repo.bin, 'mech.gate')));
        other.writeUInt16LE(183, 18);
        setGateInstead(other);
        return repo.invoke(['say.hello']);
      });

      then('the skill runs all the same, and it is told', () => {
        expect(ran.exit).toEqual(0);
        expect(ran.stdout).toContain('hello\n');
        expect(ran.stderr).toContain('ran unwatched');
        expect(asSnapshotSafe(ran.stderr)).toMatchSnapshot();
      });
    });

    when('[t1] it fails as it starts', () => {
      const ran = useBeforeAll(async () => {
        setGateInstead('#!/bin/sh\nexit 1\n');
        return repo.invoke(['say.hello']);
      });

      then('the skill runs all the same, and it is told', () => {
        expect(ran.exit).toEqual(0);
        expect(ran.stdout).toContain('hello\n');
        expect(ran.stderr).toContain('ran unwatched');
        expect(asSnapshotSafe(ran.stderr)).toMatchSnapshot();
      });
    });

    when('[t2] it is gone', () => {
      const ran = useBeforeAll(async () => {
        setGateInstead(null);
        return repo.invoke(['say.hello']);
      });

      then('the skill runs all the same, and the fix is named', () => {
        expect(ran.exit).toEqual(0);
        expect(ran.stdout).toContain('hello\n');
        expect(ran.stderr).toContain('solve = install rhachet anew');
        expect(asSnapshotSafe(ran.stderr)).toMatchSnapshot();
      });
    });
  });
});
