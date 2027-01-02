import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { given, then, when } from 'test-fns';

/**
 * .what = the clamp on the word tools of this repo: each bad input is refused, by exit 2
 * .why = each told a caller `exit 2 on bad input`, yet a misspelled path read as "no match"
 */

/** this file sits at `.agent/repo=.this/role=any/skills/`, so four hops reach the repo root */
const REPO_ROOT = join(__dirname, '..', '..', '..', '..');

const runSkill = (input: { skill: string; args: string[] }) => {
  const ran = spawnSync(
    'bash',
    [join(__dirname, `${input.skill}.sh`), ...input.args],
    { cwd: REPO_ROOT },
  );
  return {
    status: ran.status,
    stdout: ran.stdout.toString(),
    stderr: ran.stderr.toString(),
  };
};

describe('grep.skills', () => {
  given('[case1] an input no run can use', () => {
    const CASES = [
      { skill: 'grep.tally', args: ['--pattern', 'tide', '--path', 'srcc'] },
      { skill: 'grep.tally', args: ['--pattern', '(tide', '--path', 'bin'] },
      { skill: 'grep.words', args: ['--pattern', 'tide', '--path', 'srcc'] },
      { skill: 'grep.words', args: ['--pattern', '(tide', '--path', 'bin'] },
      { skill: 'word.swap', args: ['--words', 'tide=wave', '--path', 'srcc'] },
      { skill: 'code.unused', args: ['--under', 'srcc'] },
      { skill: 'code.unused', args: ['--under', 'srcc/deep/er'] },
    ];
    CASES.forEach((thisCase, index) => {
      when(`[t${index}] ${[thisCase.skill, ...thisCase.args].join(' ')}`, () => {
        then('it is refused by exit 2, and says what is wrong', () => {
          const ran = runSkill(thisCase);
          expect(ran.status).toEqual(2);
          expect(ran.stdout).toEqual('');
          expect(ran.stderr).toContain('✋ ConstraintError: ');
          expect(ran.stderr).toMatchSnapshot();
        });
      });
    });
  });

  given('[case2] a sound input with no match', () => {
    const word = ['zq', 'zq', 'zq'].join('x');
    const CASES = [
      { skill: 'grep.tally', args: ['--pattern', word, '--path', 'bin'] },
      { skill: 'grep.words', args: ['--pattern', word, '--path', 'bin'] },
      { skill: 'word.swap', args: ['--words', `${word}=tide`, '--path', 'bin'] },
    ];
    CASES.forEach((thisCase, index) => {
      when(`[t${index}] ${thisCase.skill} reads it`, () => {
        then('it exits 0', () => {
          const ran = runSkill(thisCase);
          expect(ran.status).toEqual(0);
          expect(ran.stderr).toEqual('');
          expect(ran.stdout).toMatchSnapshot();
        });
      });
    });
  });

  given('[case3] a sound input with a match, in one file', () => {
    const PATH = '.agent/repo=.this/role=any/skills/grep.tally.sh';
    const CASES = [
      { skill: 'grep.tally', args: ['--pattern', 'pipefail', '--path', PATH] },
      { skill: 'grep.words', args: ['--pattern', 'pipefail', '--path', PATH] },
      { skill: 'word.swap', args: ['--words', 'pipefail=pipefell', '--path', PATH] },
    ];
    CASES.forEach((thisCase, index) => {
      when(`[t${index}] ${thisCase.skill} reads it`, () => {
        then('it exits 0, and shows what it found', () => {
          const ran = runSkill(thisCase);
          expect(ran.status).toEqual(0);
          expect(ran.stderr).toEqual('');
          expect(ran.stdout).toMatchSnapshot();
        });
      });
    });
  });

  given('[case4] each is asked for its help', () => {
    const SKILLS = ['grep.tally', 'grep.words', 'word.swap', 'code.unused'];
    SKILLS.forEach((skill, index) => {
      when(`[t${index}] ${skill} --help`, () => {
        then('it exits 0, and says how it is used', () => {
          const ran = runSkill({ skill, args: ['--help'] });
          expect(ran.status).toEqual(0);
          expect(ran.stdout).toMatchSnapshot();
        });
      });
    });
  });
});
