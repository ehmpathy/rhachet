import { given, then, when } from 'test-fns';

import { genSampleRoleSkillFound } from '@src/.test/assets/genSampleRoleSkillFound';

import { getSkillListTreestruct } from './getSkillListTreestruct';

describe('getSkillListTreestruct', () => {
  given('[case1] single repo output', () => {
    const skills = [
      genSampleRoleSkillFound({
        slug: 'say-hello',
        path: '/path/to/say-hello.sh',
        repo: '.this',
        role: 'any',
      }),
      genSampleRoleSkillFound({
        slug: 'echo-args',
        path: '/path/to/echo-args.sh',
        repo: '.this',
        role: 'any',
      }),
    ];

    when('[t0] no pattern, no truncation', () => {
      then('shows treestruct header and count', () => {
        const result = getSkillListTreestruct({
          skills,
          pattern: null,
          truncate: true,
        });
        expect(result[0]).toBe('🪨 rhx list');
        expect(result[1]).toBe('   ├─ 2 skills found');
        expect(result).toMatchSnapshot();
      });
    });

    when('[t1] with contains pattern', () => {
      then('header shows wrapped pattern', () => {
        const result = getSkillListTreestruct({
          skills,
          pattern: 'hello',
          truncate: true,
        });
        expect(result[0]).toBe("🪨 rhx list '*hello*'");
      });
    });
  });

  given('[case2] multi repo output', () => {
    const skills = [
      genSampleRoleSkillFound({
        slug: 'wireframe',
        path: '/path/to/wireframe.sh',
        repo: 'test',
        role: 'designer',
      }),
      genSampleRoleSkillFound({
        slug: 'git.commit',
        path: '/path/to/git.commit.sh',
        repo: 'test',
        role: 'mechanic',
      }),
      genSampleRoleSkillFound({
        slug: 'say-hello',
        path: '/path/to/say-hello.sh',
        repo: '.this',
        role: 'any',
      }),
    ];

    when('[t0] no pattern', () => {
      then('shows repos and roles in tree', () => {
        const result = getSkillListTreestruct({
          skills,
          pattern: null,
          truncate: true,
        });
        expect(result).toContain('   ├─ repo=.this');
        expect(result).toContain('   └─ repo=test');
        expect(result[1]).toBe('   ├─ 3 skills found');
        expect(result).toMatchSnapshot();
      });
    });
  });

  given('[case3] 0 skills', () => {
    when('[t0] no skills', () => {
      then('shows hint line', () => {
        const result = getSkillListTreestruct({
          skills: [],
          pattern: null,
          truncate: true,
        });
        expect(result).toContain(
          '      └─ hint: run `rhachet roles link` to add skills',
        );
      });

      then('shows zero count and snapshot', () => {
        const result = getSkillListTreestruct({
          skills: [],
          pattern: null,
          truncate: true,
        });
        expect(result[1]).toBe('   └─ 0 skills found');
        expect(result).toMatchSnapshot();
      });
    });
  });

  given('[case4] 10 skills (no truncation boundary)', () => {
    const skills = Array.from({ length: 10 }, (_, i) =>
      genSampleRoleSkillFound({
        slug: `skill-${String(i).padStart(2, '0')}`,
        path: `/path/to/skill-${i}.sh`,
        repo: 'test',
        role: 'mechanic',
      }),
    );

    when('[t0] truncate enabled', () => {
      then('shows all 10 skills', () => {
        const result = getSkillListTreestruct({
          skills,
          pattern: null,
          truncate: true,
        });
        expect(result.filter((l) => l.includes('skill-'))).toHaveLength(10);
      });

      then('no truncation message', () => {
        const result = getSkillListTreestruct({
          skills,
          pattern: null,
          truncate: true,
        });
        expect(result.some((l) => l.includes('more'))).toBe(false);
      });
    });
  });

  given('[case5] 12 skills (truncation)', () => {
    const skills = Array.from({ length: 12 }, (_, i) =>
      genSampleRoleSkillFound({
        slug: `skill-${String(i).padStart(2, '0')}`,
        path: `/path/to/skill-${i}.sh`,
        repo: 'test',
        role: 'mechanic',
      }),
    );

    when('[t0] truncate enabled', () => {
      then('shows first 10 skills', () => {
        const result = getSkillListTreestruct({
          skills,
          pattern: null,
          truncate: true,
        });
        expect(result.filter((l) => l.includes('skill-'))).toHaveLength(10);
      });

      then('shows truncation message', () => {
        const result = getSkillListTreestruct({
          skills,
          pattern: null,
          truncate: true,
        });
        expect(result.some((l) => l.includes('2 more'))).toBe(true);
      });

      then('shows truncation in snapshot', () => {
        const result = getSkillListTreestruct({
          skills,
          pattern: null,
          truncate: true,
        });
        expect(result[1]).toBe('   ├─ 12 skills found');
        expect(result).toMatchSnapshot();
      });
    });

    when('[t1] truncate disabled (--all)', () => {
      then('shows all 12 skills', () => {
        const result = getSkillListTreestruct({
          skills,
          pattern: null,
          truncate: false,
        });
        expect(result.filter((l) => l.includes('skill-'))).toHaveLength(12);
      });

      then('no truncation message', () => {
        const result = getSkillListTreestruct({
          skills,
          pattern: null,
          truncate: false,
        });
        expect(result.some((l) => l.includes('more'))).toBe(false);
      });
    });
  });

  given('[case6] glob pattern', () => {
    const skills = [
      genSampleRoleSkillFound({
        slug: 'git.commit.set',
        path: '/path/to/git.commit.set.sh',
        repo: 'test',
        role: 'mechanic',
      }),
      genSampleRoleSkillFound({
        slug: 'git.commit.push',
        path: '/path/to/git.commit.push.sh',
        repo: 'test',
        role: 'mechanic',
      }),
      genSampleRoleSkillFound({
        slug: 'radio.task.push',
        path: '/path/to/radio.task.push.sh',
        repo: 'test',
        role: 'mechanic',
      }),
    ];

    when('[t0] glob pattern git.*', () => {
      then('header shows glob as-is', () => {
        const result = getSkillListTreestruct({
          skills,
          pattern: 'git.*',
          truncate: true,
        });
        expect(result[0]).toBe("🪨 rhx list 'git.*'");
      });

      then('filters to git skills only', () => {
        const result = getSkillListTreestruct({
          skills,
          pattern: 'git.*',
          truncate: true,
        });
        expect(result[1]).toBe('   ├─ 2 skills found');
      });
    });
  });
});
