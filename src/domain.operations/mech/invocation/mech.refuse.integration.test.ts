import { genTempDir, given, then, when } from 'test-fns';

import { spawnSync } from 'node:child_process';
import { statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const REFUSE = join(process.cwd(), 'bin', 'mech.refuse');
const NAMES = ['crontab', 'at', 'batch', 'systemd-run', 'systemctl'];

/** a dir with a program of each name, that says it was reached, and with which args */
const genReal = (): string => {
  const dir = genTempDir({ slug: 'mech-refuse-real' });
  for (const name of NAMES)
    writeFileSync(
      join(dir, name),
      `#!/bin/sh\necho "real ${name}: $*"\nexit 7\n`,
      { mode: 0o755 },
    );
  return dir;
};

const call = (input: { line: string; path: string; dir?: string }) => {
  const { status, stdout, stderr } = spawnSync(
    '/bin/bash',
    ['-c', input.line],
    {
      timeout: 10_000,
      env: {
        PATH: input.path,
        ...(input.dir ? { RHACHET_MECH_DIR: input.dir } : {}),
      },
    },
  );
  return {
    exit: status,
    stdout: stdout.toString('utf8'),
    stderr: stderr.toString('utf8'),
  };
};

describe('mech.refuse', () => {
  given('[case1] the stand-ins, ahead of the real ones', () => {
    const real = genReal();
    const path = `${REFUSE}:${real}`;

    when('[t0] a call would start aught that outlives the skill', () => {
      for (const line of [
        'crontab -e',
        'echo "* * * * * x" | crontab -',
        'crontab',
        'at now + 1 hour',
        'batch',
        'systemd-run --user --scope sleep 1',
        'systemctl --user start x.service',
        'systemctl start --user x.service',
        'systemctl --user enable --now x.timer',
        'systemctl --quiet --user restart x.service',
        'systemctl --user --job-mode replace start x.service',
        'systemctl -t service --user start x.service',
      ])
        then(`refused: ${line}`, () => {
          const said = call({ line, path });
          expect(said).toMatchObject({ exit: 2, stdout: '' });
          expect(said.stderr).toContain('✋ ConstraintError: a skill can');
          expect(said.stderr).toContain('cron://');
        });
      then('it says which skill, and what to do in its place', () => {
        const { stderr } = call({
          line: 'systemctl --user start x.service',
          path,
          dir: '/r/.agent/.cache/repo=surfschool/role=surfer/skill=wax.board',
        });
        expect(stderr).toContain(
          'skill = skill://repo=surfschool/role=surfer/skill=wax.board',
        );
        expect(stderr).toMatchSnapshot();
      });
      then('with no skill known, it says all the rest', () => {
        const { stderr } = call({
          line: 'systemctl --user start x.service',
          path,
        });
        expect(stderr).not.toContain('skill = ');
        expect(stderr).toMatchSnapshot();
      });
      then(
        'a skill of a package is sent to its role build, and to no file here',
        () => {
          const { stderr } = call({
            line: 'crontab -e',
            path,
            dir: '/r/.agent/.cache/repo=surfschool/role=surfer/skill=wax.board',
          });
          expect(stderr).toContain(
            'in the role build of repo=surfschool/role=surfer',
          );
          expect(stderr).not.toContain('mech.yml');
        },
      );
      then('a skill of this repo is sent to the mech.yml of its role', () => {
        const { stderr } = call({
          line: 'crontab -e',
          path,
          dir: '/r/.agent/.cache/repo=.this/role=crew/skill=wax.board',
        });
        expect(stderr).toContain(
          'declare a cron in .agent/repo=.this/role=crew/mech.yml',
        );
        expect(stderr).toMatchSnapshot();
      });
    });

    when('[t1] a call reads, or undoes', () => {
      for (const line of [
        'crontab -l',
        'crontab -u kai -l',
        'at -l',
        'at -d 3',
        'systemd-run --version',
        'systemctl --user status x.service',
        'systemctl --user stop x.service',
        'systemctl --user show -p "Main PID" start',
        'systemctl --user -t start list-units',
        'systemctl is-active x.service',
      ])
        then(`the real one has it, args and exit: ${line}`, () => {
          const [name = ''] = line.split(' ');
          expect(call({ line, path })).toEqual({
            exit: 7,
            stdout: `real ${line.replace(/"/g, '').replace(name, `${name}:`)}\n`,
            stderr: '',
          });
        });
    });
  });

  given('[case2] a box that lacks the real one', () => {
    when('[t0] a read is asked for', () => {
      then('it is told as the shell would tell it', () => {
        expect(call({ line: 'crontab -l', path: REFUSE })).toEqual({
          exit: 127,
          stdout: '',
          stderr: 'crontab: command not found\n',
        });
      });
    });
    when('[t1] a change is asked for', () => {
      then('it is refused all the same', () => {
        expect(call({ line: 'at now', path: REFUSE }).exit).toEqual(2);
      });
    });
  });

  given('[case3] a wrapper of its own, ahead of the stand-ins', () => {
    when('[t0] it passes a read on to whatever it found', () => {
      then('the real one has it, and the two never call each other', () => {
        const wrapper = genTempDir({ slug: 'mech-refuse-wrapper' });
        writeFileSync(
          join(wrapper, 'systemctl'),
          `#!/bin/sh\nexec '${join(REFUSE, 'systemctl')}' "$@"\n`,
          { mode: 0o755 },
        );
        const path = `${wrapper}:${REFUSE}:${genReal()}`;
        expect(call({ line: 'systemctl --user show x', path })).toEqual({
          exit: 7,
          stdout: 'real systemctl: --user show x\n',
          stderr: '',
        });
      });
    });
  });

  given('[case4] the files, as a package has them', () => {
    when('[t0] their modes are read', () => {
      then('each may be run', () => {
        for (const name of NAMES)
          expect(statSync(join(REFUSE, name)).mode & 0o111).toEqual(0o111);
      });
    });
  });
});
