import { ConstraintError } from 'helpful-errors';
import { genTempDir, getError, given, then, when } from 'test-fns';
import { parse as parseYaml } from 'yaml';

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setClaudeAgentFileOfActor } from './setClaudeAgentFileOfActor';

/**
 * .what = write the boot the generic render would have written, then hand the brain its file
 * .why = the op reads `boot.md` from the actor's own brain dir, as every caller leaves it
 */
const setWithBody = async (input: {
  repoPath: string;
  brainDir: string;
  body: string;
  hasRoles: boolean;
  actorExid?: string;
}) => {
  writeFileSync(join(input.brainDir, 'boot.md'), input.body);
  return setClaudeAgentFileOfActor({
    repoPath: input.repoPath,
    brainDir: input.brainDir,
    actorExid: input.actorExid ?? 'repo=ambient',
    hasRoles: input.hasRoles,
  });
};

const genBrainDir = (input: { slug: string; settings: object | null }) => {
  const repoPath = genTempDir({ slug: input.slug });
  const brainDir = join(repoPath, 'brain', '.claude');
  mkdirSync(brainDir, { recursive: true });
  if (input.settings)
    writeFileSync(
      join(brainDir, 'settings.of.repo.json'),
      `${JSON.stringify(input.settings)}\n`,
    );
  return { repoPath, brainDir };
};

const readSettings = (input: { brainDir: string }) =>
  JSON.parse(
    readFileSync(join(input.brainDir, 'settings.of.repo.json'), 'utf8'),
  );

describe('setClaudeAgentFileOfActor', () => {
  given('[case1] a brain dir, and a render that has roles', () => {
    const { repoPath, brainDir } = genBrainDir({
      slug: 'ambient-agent-case1',
      settings: {
        claudeMdExcludes: ['x'],
        permissions: { deny: ['Bash(rm:*)'] },
      },
    });

    when('[t0] the agent is set', () => {
      then(
        'the file is created, with the boot body as its prompt',
        async () => {
          const result = await setWithBody({
            repoPath,
            brainDir,
            body: 'BOOT BODY\n',
            hasRoles: true,
          });
          expect(result.kind).toEqual('CREATED');
          const file = readFileSync(
            join(brainDir, 'agents', 'ambient.md'),
            'utf8',
          );
          expect(file).toContain('name: "ambient"');
          expect(file).toContain('claude --agent <yours>');
          expect(file.endsWith('---\nBOOT BODY\n')).toEqual(true);
          // no `tools` line: the agent inherits every tool a plain session has
          expect(file).not.toContain('tools:');
        },
      );

      then(
        'the frontmatter is valid yaml, and the description keeps its colon',
        () => {
          const file = readFileSync(
            join(brainDir, 'agents', 'ambient.md'),
            'utf8',
          );
          const [, frontmatter] = file.split('---\n');
          const parsed = parseYaml(frontmatter!) as Record<string, unknown>;
          expect(parsed.name).toEqual('ambient');
          expect(parsed.description).toContain(
            'one session: claude --agent <yours>',
          );
          expect(Object.keys(parsed).sort()).toEqual(['description', 'name']);
        },
      );

      then('the keys land beside it, and the settings of a human stay', () => {
        expect(readSettings({ brainDir })).toEqual({
          claudeMdExcludes: ['x'],
          agent: 'ambient',
          permissions: { deny: ['Agent(ambient)', 'Bash(rm:*)'] },
        });
      });
    });

    when('[t1] the agent is set again with the same body', () => {
      then('it is unchanged, and the deny is not doubled', async () => {
        const result = await setWithBody({
          repoPath,
          brainDir,
          body: 'BOOT BODY\n',
          hasRoles: true,
        });
        expect(result.kind).toEqual('UNCHANGED');
        expect(readSettings({ brainDir }).permissions.deny).toEqual([
          'Agent(ambient)',
          'Bash(rm:*)',
        ]);
      });
    });

    when('[t2] a brief changes, so the body changes', () => {
      then('the file is upgraded', async () => {
        const result = await setWithBody({
          repoPath,
          brainDir,
          body: 'BOOT BODY v2\n',
          hasRoles: true,
        });
        expect(result.kind).toEqual('UPGRADED');
        expect(
          readFileSync(join(brainDir, 'agents', 'ambient.md'), 'utf8'),
        ).toContain('BOOT BODY v2');
      });
    });

    when('[t3] the last ambient role goes', () => {
      then(
        'the file and the keys go; the settings of a human stay',
        async () => {
          const result = await setWithBody({
            repoPath,
            brainDir,
            body: '',
            hasRoles: false,
          });
          expect(result.kind).toEqual('DROPPED');
          expect(existsSync(join(brainDir, 'agents', 'ambient.md'))).toEqual(
            false,
          );
          expect(readSettings({ brainDir })).toEqual({
            claudeMdExcludes: ['x'],
            permissions: { deny: ['Bash(rm:*)'] },
          });
        },
      );
    });
  });

  given(
    '[case2] a brain dir with no settings file, and a render with no roles',
    () => {
      const { repoPath, brainDir } = genBrainDir({
        slug: 'ambient-agent-case2',
        settings: null,
      });

      when('[t0] the agent is set', () => {
        then(
          'no file and no key land: an empty body never replaces the default prompt',
          async () => {
            const result = await setWithBody({
              repoPath,
              brainDir,
              body: '',
              hasRoles: false,
            });
            expect(result.kind).toEqual('ABSENT');
            expect(existsSync(join(brainDir, 'agents', 'ambient.md'))).toEqual(
              false,
            );
            expect(existsSync(join(brainDir, 'settings.of.repo.json'))).toEqual(
              false,
            );
          },
        );
      });
    },
  );

  given(
    '[case3] a settings file where a human set an agent of their own, and roles go',
    () => {
      const { repoPath, brainDir } = genBrainDir({
        slug: 'ambient-agent-case3',
        settings: { agent: 'my-reviewer' },
      });

      when('[t0] the agent is dropped', () => {
        then('the human agent stays', async () => {
          await setWithBody({
            repoPath,
            brainDir,
            body: '',
            hasRoles: false,
          });
          expect(readSettings({ brainDir })).toEqual({ agent: 'my-reviewer' });
        });
      });
    },
  );

  given(
    '[case5] a settings file whose permissions value has the wrong shape',
    () => {
      const { repoPath, brainDir } = genBrainDir({
        slug: 'ambient-agent-case5',
        settings: { permissions: { deny: 'Bash(rm:*)' } },
      });

      when('[t0] the agent is set', () => {
        then(
          'it refuses, and the settings file is left as the human wrote it',
          async () => {
            const error = await getError(
              setWithBody({
                repoPath,
                brainDir,
                body: 'BOOT BODY\n',
                hasRoles: true,
              }),
            );
            expect(error).toBeInstanceOf(ConstraintError);
            expect(error.message).toContain(
              'permissions.deny is not a list of strings',
            );
            expect((error as ConstraintError).metadata).toEqual({
              at: 'permissions.deny',
              hint: 'fix the value in the settings file, then run `rhx init` again',
            });
            expect(readSettings({ brainDir })).toEqual({
              permissions: { deny: 'Bash(rm:*)' },
            });
          },
        );
      });
    },
  );

  given(
    '[case6] a settings file whose permissions value is not an object',
    () => {
      const { repoPath, brainDir } = genBrainDir({
        slug: 'ambient-agent-case6',
        settings: { permissions: ['Bash(rm:*)'] },
      });

      when('[t0] the agent is set', () => {
        then(
          'it refuses, names where and the fix, and leaves the file as written',
          async () => {
            const error = await getError(
              setWithBody({
                repoPath,
                brainDir,
                body: 'BOOT BODY\n',
                hasRoles: true,
              }),
            );
            expect(error).toBeInstanceOf(ConstraintError);
            expect(error.message).toContain('settings value is not an object');
            expect((error as ConstraintError).metadata).toEqual({
              at: 'permissions',
              hint: 'fix the value in the settings file, then run `rhx init` again',
            });
            expect(readSettings({ brainDir })).toEqual({
              permissions: ['Bash(rm:*)'],
            });
          },
        );
      });
    },
  );

  given(
    '[case8] a settings file whose deny is not a list, and the roles go',
    () => {
      const { repoPath, brainDir } = genBrainDir({
        slug: 'ambient-agent-case8',
        settings: { permissions: { deny: 'Bash(rm:*)' } },
      });

      when('[t0] the agent is dropped', () => {
        then(
          'it refuses the same way, and leaves the file as written',
          async () => {
            const error = await getError(
              setWithBody({
                repoPath,
                brainDir,
                body: '',
                hasRoles: false,
              }),
            );
            expect(error).toBeInstanceOf(ConstraintError);
            expect(error.message).toContain(
              'permissions.deny is not a list of strings',
            );
            expect(readSettings({ brainDir })).toEqual({
              permissions: { deny: 'Bash(rm:*)' },
            });
          },
        );
      });
    },
  );

  given(
    '[case9] a settings file whose permissions is null, and the roles go',
    () => {
      const { repoPath, brainDir } = genBrainDir({
        slug: 'ambient-agent-case9',
        settings: { permissions: null },
      });

      when('[t0] the agent is dropped', () => {
        then(
          'it does not refuse, as the add path reads null as empty',
          async () => {
            await setWithBody({
              repoPath,
              brainDir,
              body: '',
              hasRoles: false,
            });
            expect(readSettings({ brainDir })).toEqual({ permissions: null });
          },
        );
      });
    },
  );

  given(
    '[case7] a settings file whose top-level value is not an object',
    () => {
      const { repoPath, brainDir } = genBrainDir({
        slug: 'ambient-agent-case7',
        settings: ['not', 'an', 'object'],
      });

      when('[t0] the agent is set', () => {
        then(
          'it refuses, names the file and the fix, and leaves the file as written',
          async () => {
            const error = await getError(
              setWithBody({
                repoPath,
                brainDir,
                body: 'BOOT BODY\n',
                hasRoles: true,
              }),
            );
            expect(error).toBeInstanceOf(ConstraintError);
            expect(error.message).toContain('settings value is not an object');
            expect((error as ConstraintError).metadata).toEqual({
              at: 'settings.of.repo.json',
              hint: 'fix the value in the settings file, then run `rhx init` again',
            });
            // the refusal came before any write, so no orphan agent file is left
            expect(existsSync(join(brainDir, 'agents', 'ambient.md'))).toEqual(
              false,
            );
          },
        );
      });
    },
  );

  given('[case10] an actor that is not the repo actor', () => {
    const { repoPath, brainDir } = genBrainDir({
      slug: 'ambient-agent-case10',
      settings: null,
    });

    when('[t0] the actor is a hash actor whose hash is digits alone', () => {
      then(
        'the file and the key carry its own name, the name quoted as a string',
        async () => {
          const result = await setWithBody({
            repoPath,
            brainDir,
            body: 'BOOT BODY\n',
            hasRoles: true,
            actorExid: 'hash=12345678',
          });
          expect(result.kind).toEqual('CREATED');
          const file = readFileSync(
            join(brainDir, 'agents', '12345678.md'),
            'utf8',
          );
          const [, frontmatter] = file.split('---\n');
          // a bare digits name reads as a number, so the frontmatter quotes it
          expect(
            (parseYaml(frontmatter!) as Record<string, unknown>).name,
          ).toEqual('12345678');
          expect(readSettings({ brainDir })).toEqual({
            agent: '12345678',
            permissions: { deny: ['Agent(12345678)'] },
          });
        },
      );
    });
  });

  given(
    '[case11] a file under agents/ that a human wrote, by the name of the actor',
    () => {
      const { repoPath, brainDir } = genBrainDir({
        slug: 'ambient-agent-case11',
        settings: { claudeMdExcludes: ['x'] },
      });
      const pathOfHuman = join(brainDir, 'agents', 'builder.md');
      mkdirSync(join(brainDir, 'agents'), { recursive: true });
      writeFileSync(pathOfHuman, '---\nname: builder\n---\nmy own agent\n');

      when('[t0] the actor is named builder, and has roles', () => {
        then(
          'it refuses, names the fix, and the file and the settings stay as written',
          async () => {
            const error = await getError(
              setWithBody({
                repoPath,
                brainDir,
                body: 'BOOT BODY\n',
                hasRoles: true,
                actorExid: 'slug=builder',
              }),
            );
            expect(error).toBeInstanceOf(ConstraintError);
            expect(error.message).toContain('is a file of yours');
            expect((error as ConstraintError).metadata?.hint).toContain(
              'move your file to another name',
            );
            expect(readFileSync(pathOfHuman, 'utf8')).toContain('my own agent');
            expect(readSettings({ brainDir })).toEqual({
              claudeMdExcludes: ['x'],
            });
          },
        );
      });

      when('[t1] the actor is named builder, and its roles go', () => {
        then('the file of the human stays, and is never dropped', async () => {
          const result = await setWithBody({
            repoPath,
            brainDir,
            body: '',
            hasRoles: false,
            actorExid: 'slug=builder',
          });
          expect(result.kind).toEqual('ABSENT');
          expect(readFileSync(pathOfHuman, 'utf8')).toContain('my own agent');
        });
      });
    },
  );

  given(
    '[case4] a settings file where a human set an agent of their own, and roles exist',
    () => {
      const { repoPath, brainDir } = genBrainDir({
        slug: 'ambient-agent-case4',
        settings: { agent: 'my-reviewer' },
      });

      when('[t0] the agent is set', () => {
        then(
          'the human value is replaced, and the result names it',
          async () => {
            const result = await setWithBody({
              repoPath,
              brainDir,
              body: 'BOOT BODY\n',
              hasRoles: true,
            });
            expect(result.replaced).toEqual('my-reviewer');
            expect(readSettings({ brainDir }).agent).toEqual('ambient');
          },
        );
      });

      when('[t1] the agent is set again', () => {
        then('no value is replaced, so the report is silent', async () => {
          const result = await setWithBody({
            repoPath,
            brainDir,
            body: 'BOOT BODY\n',
            hasRoles: true,
          });
          expect(result.replaced).toEqual(null);
        });
      });
    },
  );
});
