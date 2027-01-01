import { getError, given, then, useBeforeAll, useThen, when } from 'test-fns';

import { chmodSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { findUniqueSkillExecutable } from './findUniqueSkillExecutable';

describe('findUniqueSkillExecutable', () => {
  const testDir = resolve(__dirname, './.temp/findUniqueSkillExecutable');
  const originalCwd = process.cwd();

  afterAll(() => {
    process.chdir(originalCwd);
  });

  /**
   * .what = a fresh dir of the case's own, with each skill as an executable file in its role's dir, and
   *   the process in it
   * .why = the skills are found by the dir the process is in, so each case needs a dir that is its own
   */
  const setDirOfCase = (input: {
    slug: string;
    skills: { dir: string; names: string[] }[];
  }): { dir: string } => {
    const dir = resolve(testDir, input.slug);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    for (const { dir: skillsDir, names } of input.skills) {
      mkdirSync(resolve(dir, skillsDir), { recursive: true });
      for (const name of names) {
        const path = resolve(dir, skillsDir, `${name}.sh`);
        writeFileSync(path, `#!/usr/bin/env bash\necho ${name}`);
        chmodSync(path, '755');
      }
    }
    process.chdir(dir);
    return { dir };
  };

  given('skill exists in exactly one location', () => {
    useBeforeAll(async () =>
      setDirOfCase({
        slug: 'one',
        skills: [{ dir: '.agent/repo=.this/role=any/skills', names: ['init'] }],
      }),
    );

    when('finding by slugSkill only', () => {
      then('returns the unique skill', () => {
        const result = findUniqueSkillExecutable({
          askedBy: 'caller',
          slugSkill: 'init',
        });
        expect(result.slug).toBe('init');
        expect(result.repo).toBe('.this');
        expect(result.role).toBe('any');
      });
    });

    when('finding with explicit repo filter', () => {
      then('returns the skill', () => {
        const result = findUniqueSkillExecutable({
          askedBy: 'caller',
          slugSkill: 'init',
          slugRepo: '.this',
        });
        expect(result.slug).toBe('init');
      });
    });

    when('finding with explicit role filter', () => {
      then('returns the skill', () => {
        const result = findUniqueSkillExecutable({
          askedBy: 'caller',
          slugSkill: 'init',
          slugRole: 'any',
        });
        expect(result.slug).toBe('init');
      });
    });
  });

  given('skill does not exist but other skills do', () => {
    useBeforeAll(async () =>
      setDirOfCase({
        slug: 'others',
        skills: [
          {
            dir: '.agent/repo=.this/role=any/skills',
            names: ['init', 'build', 'deploy'],
          },
        ],
      }),
    );

    when('finding nonexistent skill', () => {
      const refusal = useThen('a caller asks', async () => ({
        error: await getError(async () =>
          findUniqueSkillExecutable({
            askedBy: 'caller',
            slugSkill: 'nonexistent',
          }),
        ),
      }));

      then('error lists available skills', () => {
        expect(refusal.error.message).toContain('available skills:');
        expect(refusal.error.message).toContain('init');
        expect(refusal.error.message).toContain('build');
        expect(refusal.error.message).toContain('deploy');
      });

      then('error includes tip about linking roles', () => {
        expect(refusal.error.message).toContain('tip:');
        expect(refusal.error.message).toContain('npx rhachet roles link');
        expect(refusal.error.message).toContain('--role');
      });
    });

    when('a hook finds nonexistent skill', () => {
      const refusal = useThen('a hook asks', async () => ({
        error: await getError(async () =>
          findUniqueSkillExecutable({
            askedBy: 'hook',
            slugSkill: 'nonexistent',
          }),
        ),
      }));

      then('a hook gets no such tip, since its clone may be denied it', () => {
        expect(refusal.error.message).toContain('no skill "nonexistent" found');
        expect(refusal.error.message).toContain('available skills:');
        expect(refusal.error.message).not.toContain('roles link');
      });
    });
  });

  given('skill does not exist', () => {
    useBeforeAll(async () =>
      setDirOfCase({
        slug: 'none',
        skills: [{ dir: '.agent/repo=.this/role=any/skills', names: [] }],
      }),
    );

    when('finding nonexistent skill', () => {
      const refusal = useThen('a caller asks', async () => ({
        error: await getError(async () =>
          findUniqueSkillExecutable({
            askedBy: 'caller',
            slugSkill: 'nonexistent',
          }),
        ),
      }));

      then('throws error with skill name', () => {
        expect(refusal.error.message).toContain('no skill "nonexistent" found');
      });

      then('error mentions "any linked role"', () => {
        expect(refusal.error.message).toContain('in any linked role');
      });
    });

    when('finding with repo filter that has no match', () => {
      then('error mentions the repo filter', async () => {
        const error = await getError(() =>
          findUniqueSkillExecutable({
            askedBy: 'caller',
            slugSkill: 'nonexistent',
            slugRepo: '.this',
          }),
        );
        expect(error?.message).toContain('--repo .this');
      });
    });

    when('finding with role filter that has no match', () => {
      then('error mentions the role filter', async () => {
        const error = await getError(() =>
          findUniqueSkillExecutable({
            askedBy: 'caller',
            slugSkill: 'nonexistent',
            slugRole: 'any',
          }),
        );
        expect(error?.message).toContain('--role any');
      });
    });

    when('finding with both repo and role filters', () => {
      then('error mentions both filters', async () => {
        const error = await getError(() =>
          findUniqueSkillExecutable({
            askedBy: 'caller',
            slugSkill: 'nonexistent',
            slugRepo: '.this',
            slugRole: 'any',
          }),
        );
        expect(error?.message).toContain('--repo .this');
        expect(error?.message).toContain('--role any');
      });
    });
  });

  given('skill exists in multiple locations', () => {
    useBeforeAll(async () =>
      setDirOfCase({
        slug: 'roles',
        skills: [
          { dir: '.agent/repo=.this/role=mechanic/skills', names: ['dupe'] },
          { dir: '.agent/repo=.this/role=designer/skills', names: ['dupe'] },
        ],
      }),
    );

    when('finding without disambiguation', () => {
      const refusal = useThen('a caller asks', async () => ({
        error: await getError(async () =>
          findUniqueSkillExecutable({ askedBy: 'caller', slugSkill: 'dupe' }),
        ),
      }));

      then('throws error about multiple matches', () => {
        expect(refusal.error.message).toContain('multiple skills found');
      });

      then('error lists all matching locations', () => {
        expect(refusal.error.message).toContain('role=mechanic');
        expect(refusal.error.message).toContain('role=designer');
      });

      then('error suggests disambiguation flags', () => {
        expect(refusal.error.message).toContain('--repo');
        expect(refusal.error.message).toContain('--role');
      });
    });

    when('disambiguating with slugRole', () => {
      then('returns the correct skill', () => {
        const result = findUniqueSkillExecutable({
          askedBy: 'caller',
          slugSkill: 'dupe',
          slugRole: 'mechanic',
        });
        expect(result.slug).toBe('dupe');
        expect(result.role).toBe('mechanic');
      });
    });
  });

  given('skill exists in multiple repos', () => {
    useBeforeAll(async () =>
      setDirOfCase({
        slug: 'repos',
        skills: [
          { dir: '.agent/repo=.this/role=any/skills', names: ['common'] },
          {
            dir: '.agent/repo=ehmpathy/role=mechanic/skills',
            names: ['common'],
          },
        ],
      }),
    );

    when('finding without disambiguation', () => {
      const refusal = useThen('a caller asks', async () => ({
        error: await getError(async () =>
          findUniqueSkillExecutable({ askedBy: 'caller', slugSkill: 'common' }),
        ),
      }));

      then('throws error about multiple matches', () => {
        expect(refusal.error.message).toContain('multiple skills found');
      });

      then('error lists both repos', () => {
        expect(refusal.error.message).toContain('repo=.this');
        expect(refusal.error.message).toContain('repo=ehmpathy');
      });
    });

    when('disambiguating with slugRepo', () => {
      then('returns the correct skill', () => {
        const result = findUniqueSkillExecutable({
          askedBy: 'caller',
          slugSkill: 'common',
          slugRepo: 'ehmpathy',
        });
        expect(result.slug).toBe('common');
        expect(result.repo).toBe('ehmpathy');
      });
    });
  });

  given('skill only in external repo (not .this)', () => {
    useBeforeAll(async () =>
      setDirOfCase({
        slug: 'external',
        skills: [
          {
            dir: '.agent/repo=ehmpathy/role=mechanic/skills',
            names: ['deploy'],
          },
        ],
      }),
    );

    when('finding by slugSkill only', () => {
      then('returns the skill from external repo', () => {
        const result = findUniqueSkillExecutable({
          askedBy: 'caller',
          slugSkill: 'deploy',
        });
        expect(result.slug).toBe('deploy');
        expect(result.repo).toBe('ehmpathy');
        expect(result.role).toBe('mechanic');
      });
    });

    when('finding with explicit external slugRepo', () => {
      then('returns the skill', () => {
        const result = findUniqueSkillExecutable({
          askedBy: 'caller',
          slugSkill: 'deploy',
          slugRepo: 'ehmpathy',
        });
        expect(result.repo).toBe('ehmpathy');
      });
    });

    when('finding with wrong slugRepo filter', () => {
      then('throws error mentioning the filter', async () => {
        const error = await getError(() =>
          findUniqueSkillExecutable({
            askedBy: 'caller',
            slugSkill: 'deploy',
            slugRepo: '.this',
          }),
        );
        expect(error?.message).toContain('no skill "deploy" found');
        expect(error?.message).toContain('--repo .this');
      });
    });
  });

  given('no .agent directory exists', () => {
    useBeforeAll(async () => setDirOfCase({ slug: 'bare', skills: [] }));

    when('finding any skill', () => {
      then('throws helpful error', async () => {
        const error = await getError(() =>
          findUniqueSkillExecutable({
            askedBy: 'caller',
            slugSkill: 'anything',
          }),
        );
        expect(error?.message).toContain('no skill "anything" found');
      });
    });
  });
});
