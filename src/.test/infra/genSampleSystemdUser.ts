import { genTempDir } from 'test-fns';

import { getOneSystemdUserDir } from '@src/infra/systemd/getOneSystemdUserDir';

import { execFileSync } from 'node:child_process';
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

/**
 * .what = this person's own systemd, asked by way of a `systemctl` that notes each call, and a runtime dir
 *   of the test's own that it answers in as well
 * .why = what a slice does is systemd's and the kernel's to say, so no stand-in answers for either. the
 *   notes tell how often it was asked
 *
 * .note = `setRuntime` points this process there till `teardown`, which takes away each slice of the
 *   worktrees it is given, and no other's
 */
export const genSampleSystemdUser = (input: { slug: string }) => {
  const dir = genTempDir({ slug: `${input.slug}-systemctl` });
  const calls = join(dir, 'calls');
  writeFileSync(calls, '');
  const pathReal = process.env['PATH'] ?? '';
  const systemctl = execFileSync('which', ['systemctl'], { env: process.env })
    .toString('utf8')
    .trim();
  writeFileSync(
    join(dir, 'systemctl'),
    `#!/bin/sh\necho "$*" >> '${calls}'\nexec '${systemctl}' "$@"\n`,
    { mode: 0o755 },
  );

  // systemd's own socket is in the real runtime dir, so ours leads to it
  const runtimeReal = process.env['XDG_RUNTIME_DIR'] ?? '';
  const runtime = genTempDir({ slug: `${input.slug}-run` });
  symlinkSync(join(runtimeReal, 'systemd'), join(runtime, 'systemd'));
  symlinkSync(join(runtimeReal, 'bus'), join(runtime, 'bus'));
  const ask = (args: string[]): string =>
    execFileSync(systemctl, ['--user', ...args], {
      env: { ...process.env, XDG_RUNTIME_DIR: runtimeReal },
      stdio: ['ignore', 'pipe', 'ignore'],
    }).toString('utf8');

  /** the drop-ins there are of one worktree's slices */
  const getAllDropins = (tree8: string): string[] =>
    existsSync(getOneSystemdUserDir())
      ? readdirSync(getOneSystemdUserDir())
          .filter((name) => new RegExp(`^rhachet-${tree8}[.-]`).test(name))
          .sort()
      : [];

  return {
    runtime,
    setRuntime: (): void => {
      process.env['XDG_RUNTIME_DIR'] = runtime;
    },

    /** a home of a test's own, whose units are the ones that this person's systemd looks at */
    linkUnitsInto: (home: string): void => {
      const units = getOneSystemdUserDir();
      mkdirSync(units, { recursive: true });
      mkdirSync(join(home, '.config', 'systemd'), { recursive: true });
      symlinkSync(units, join(home, '.config', 'systemd', 'user'));
    },

    /** a `PATH` whose systemctl notes each call */
    path: `${dir}:${pathReal}`,

    /** each call since this was last asked, less its `--user` */
    takeCalls: (): string[] => {
      const all = readFileSync(calls, 'utf8')
        .split('\n')
        .filter((line) => line.length > 0)
        .flatMap((line) => [line.replace(/^--user /, '')]);
      writeFileSync(calls, '');
      return all;
    },
    ask,
    getAllDropins,

    /** a slice's drop-in, as one that is there from before */
    putDropin: (slice: string, text: string): void => {
      const at = join(getOneSystemdUserDir(), `${slice}.d`);
      mkdirSync(at, { recursive: true });
      writeFileSync(join(at, 'box.conf'), text);
    },
    teardown: (trees8: string[]): void => {
      process.env['XDG_RUNTIME_DIR'] = runtimeReal;
      for (const tree8 of trees8) {
        for (const name of getAllDropins(tree8))
          rmSync(join(getOneSystemdUserDir(), name), { recursive: true });
        ask(['stop', `rhachet-${tree8}.slice`]);
      }
      ask(['daemon-reload']);
    },
  };
};
