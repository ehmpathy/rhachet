import { genTempDir, given, then, when } from 'test-fns';

import {
  CALLS_READ,
  CALLS_REFUSED,
} from '@src/.test/assets/mech/callsOfInvoke';

import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { asCallOfInvoke } from './asCallOfInvoke';

const PATH_BIN = join(__dirname, '../../../bin');

/**
 * .what = a repo with one skill, `echo-args`, that writes each arg it got to `args.out`, and with
 *   this tree's own `rhx` and `rhachet` as its installed bins
 */
const genRepoWithEchoArgs = (): string => {
  const repo = genTempDir({ slug: 'as-call-of-invoke', git: true });
  const skills = join(repo, '.agent/repo=.this/role=any/skills');
  mkdirSync(skills, { recursive: true });
  writeFileSync(
    join(skills, 'echo-args.sh'),
    `#!/usr/bin/env bash\nprintf '%s\\0' "$@" > args.out\n`,
    { mode: 0o755 },
  );
  const bins = join(repo, 'node_modules/.bin');
  mkdirSync(bins, { recursive: true });
  symlinkSync(join(PATH_BIN, 'rhx'), join(bins, 'rhx'));
  symlinkSync(join(PATH_BIN, 'run'), join(bins, 'rhachet'));
  return repo;
};

describe('asCallOfInvoke, beside a real shell and the real rhx', () => {
  const repo = genRepoWithEchoArgs();
  const runByShell = (command: string) => {
    rmSync(join(repo, 'args.out'), { force: true });
    return spawnSync('bash', ['-c', command], {
      cwd: repo,
      env: {
        ...process.env,
        PATH: `${join(repo, 'node_modules/.bin')}:${process.env.PATH}`,
      },
    });
  };

  given('[case1] each call the reader reads', () => {
    for (const [index, thisCase] of CALLS_READ.entries())
      when(`[t${index}] the call is ${thisCase.description}`, () => {
        then('the skill gets those args, byte for byte', () => {
          const result = runByShell(thisCase.invoke);
          expect(result.stderr.toString()).toEqual('');
          const args = readFileSync(join(repo, 'args.out'), 'utf-8')
            .split('\0')
            .slice(0, -1);
          expect(args).toEqual(
            asCallOfInvoke({ invoke: thisCase.invoke }).call?.args,
          );
        });
      });
  });

  given('[case2] a call the reader refuses since rhx does', () => {
    const cases = CALLS_REFUSED.filter((one) => one.lack.startsWith('`--'));
    when('[t0] the list is read', () => {
      then('there are three of them', () => {
        expect(cases.length).toEqual(3);
      });
    });
    for (const [index, thisCase] of cases.entries())
      when(`[t${index + 1}] the call has ${thisCase.description}`, () => {
        then('rhx runs no skill, and exits above 0', () => {
          const result = runByShell(
            thisCase.invoke.replace(' x', ' echo-args'),
          );
          expect(result.status).toBeGreaterThan(0);
          expect(existsSync(join(repo, 'args.out'))).toEqual(false);
        });
      });
  });
});
