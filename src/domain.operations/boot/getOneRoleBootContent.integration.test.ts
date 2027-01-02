import { ConstraintError } from 'helpful-errors';
import { genTempDir, getError, given, then, when } from 'test-fns';

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  BOOT_CACHE_BOUNDARY_DEFANGED,
  BOOT_CACHE_BOUNDARY_LINE,
} from './getOneBootCacheBoundary';
import { getOneRoleBootContent } from './getOneRoleBootContent';

/**
 * .what = write one role dir with two briefs, one skill, and an optional boot.yml
 */
const genRoleDir = (input: {
  slug: string;
  bootYml: string | null;
}): string => {
  const repoPath = genTempDir({ slug: input.slug });
  const roleDir = join(repoPath, '.agent', 'repo=.this', 'role=any');
  mkdirSync(join(roleDir, 'briefs'), { recursive: true });
  mkdirSync(join(roleDir, 'skills'), { recursive: true });
  writeFileSync(join(roleDir, 'readme.md'), 'readme body');
  writeFileSync(join(roleDir, 'briefs', 'core.md'), 'core brief body');
  writeFileSync(join(roleDir, 'briefs', 'extra.md'), 'extra brief body');
  writeFileSync(
    join(roleDir, 'skills', 'hello.sh'),
    '#!/bin/bash\n# .what = say hello\necho hi',
  );
  if (input.bootYml !== null)
    writeFileSync(join(roleDir, 'boot.yml'), input.bootYml);
  return repoPath;
};

describe('getOneRoleBootContent', () => {
  given(
    '[case1] a role with a boot.yml that says one brief and refs the other',
    () => {
      when('[t0] rendered', () => {
        then(
          'the said brief is inlined, the ref brief is a path, and stats count both',
          async () => {
            const repoPath = genRoleDir({
              slug: 'getOneRoleBootContent-c1t0',
              bootYml:
                'always:\n  briefs:\n    say:\n      - briefs/core.md\n    ref:\n      - briefs/extra.md\n',
            });

            const { body, stats } = await getOneRoleBootContent({
              slugRepo: '.this',
              slugRole: 'any',
              subjects: null,
              cwd: repoPath,
            });

            expect(body).toContain(
              '<brief.say path=".agent/repo=.this/role=any/briefs/core.md">\ncore brief body\n</brief.say>',
            );
            expect(body).toContain(
              '<brief.ref path=".agent/repo=.this/role=any/briefs/extra.md"/>',
            );
            expect(body).not.toContain('extra brief body');
            expect(body).not.toContain('<stats>');
            expect(stats.roles).toEqual(1);
            expect(stats.briefsSay).toEqual(1);
            expect(stats.briefsRef).toEqual(1);
            expect(stats.chars).toBeGreaterThan('core brief body'.length);
          },
        );
      });
    },
  );

  given('[case2] a role with no boot.yml', () => {
    when('[t0] rendered twice', () => {
      then(
        'both briefs are said, and the two bodies are byte-equal',
        async () => {
          const repoPath = genRoleDir({
            slug: 'getOneRoleBootContent-c2t0',
            bootYml: null,
          });
          const render = () =>
            getOneRoleBootContent({
              slugRepo: '.this',
              slugRole: 'any',
              subjects: null,
              cwd: repoPath,
            });

          const first = await render();
          const second = await render();

          expect(first.body).toContain('core brief body');
          expect(first.body).toContain('extra brief body');
          expect(second.body).toEqual(first.body);
        },
      );
    });
  });

  given('[case3] a boot.yml with say: []', () => {
    when('[t0] rendered', () => {
      then('no brief is said', async () => {
        const repoPath = genRoleDir({
          slug: 'getOneRoleBootContent-c3t0',
          bootYml: 'always:\n  briefs:\n    say: []\n',
        });

        const { stats } = await getOneRoleBootContent({
          slugRepo: '.this',
          slugRole: 'any',
          subjects: null,
          cwd: repoPath,
        });

        expect(stats.briefsSay).toEqual(0);
      });
    });
  });

  given('[case4] a boot.yml with no say key (parsed as say: null)', () => {
    when('[t0] rendered', () => {
      then('every brief not ref-listed is said', async () => {
        const repoPath = genRoleDir({
          slug: 'getOneRoleBootContent-c4t0',
          bootYml: 'briefs:\n  ref:\n    - briefs/extra.md\n',
        });

        const { body, stats } = await getOneRoleBootContent({
          slugRepo: '.this',
          slugRole: 'any',
          subjects: null,
          cwd: repoPath,
        });

        expect(body).toContain('core brief body');
        expect(body).not.toContain('extra brief body');
        expect(stats.briefsSay).toEqual(1);
        expect(stats.briefsRef).toEqual(1);
      });
    });
  });

  given('[case6] the same role content, under two different repo paths', () => {
    when('[t0] each is rendered', () => {
      /**
       * .what = the cross-worktree clamp behind the cache-eligible claim (M2)
       * .why = a prompt cache hits on a byte-identical prefix. so a second worktree, a
       *   colleague's checkout, or CI reads the cache ONLY if the corpus carries no bytes
       *   that vary by where the repo sits. `[case2]` renders twice at ONE path, which
       *   proves idempotence and says naught about portability — a leaked absolute path
       *   is stable across two renders of one dir and differs across two dirs
       *
       * .note = this clamps the half rhachet owns. that a byte-identical prefix then bills
       *   a cache read is the brain-cli's half, and the journey's M2 step measures it
       */
      then('the two bodies are byte-equal — no path leaks in', async () => {
        const render = (repoPath: string) =>
          getOneRoleBootContent({
            slugRepo: '.this',
            slugRole: 'any',
            subjects: null,
            cwd: repoPath,
          });

        const pathHere = genRoleDir({
          slug: 'getOneRoleBootContent-c6t0-here',
          bootYml: null,
        });
        const pathThere = genRoleDir({
          slug: 'getOneRoleBootContent-c6t0-there',
          bootYml: null,
        });

        // .note = without this the clamp is vacuous: two renders of ONE dir would
        //   pass it while a leaked path went uncaught. the paths differ in length
        //   too, so a leak cannot coincide on char count either
        expect(pathThere).not.toEqual(pathHere);
        expect(pathThere.length).not.toEqual(pathHere.length);

        const here = await render(pathHere);
        const there = await render(pathThere);

        expect(there.body).toEqual(here.body);
        expect(there.stats.chars).toEqual(here.stats.chars);
      });
    });
  });

  given(
    '[case7] a refused mod over one role of a slug three repos ship',
    () => {
      /**
       * .what = write ehmpathy/mechanic, acme/mechanic and .this/mechanic, plus a mod whose
       *         typo file its plan refuses
       */
      const genRepoSameSlug = (input: { slug: string; of: string }): string => {
        const repoPath = genTempDir({ slug: input.slug });
        for (const repo of ['ehmpathy', 'acme', '.this']) {
          const roleDir = join(
            repoPath,
            '.agent',
            `repo=${repo}`,
            'role=mechanic',
          );
          mkdirSync(join(roleDir, 'briefs'), { recursive: true });
          writeFileSync(
            join(roleDir, 'briefs', 'rule.require.surf-wax.md'),
            `${repo} brief body`,
          );
        }
        const modDir = join(repoPath, '.agent', 'repo=.mods', 'role=mechanic');
        mkdirSync(join(modDir, 'briefs'), { recursive: true });
        writeFileSync(join(modDir, 'boot.yml'), `of: ${input.of}\n`);
        writeFileSync(
          join(modDir, 'briefs', 'rule.require.surf-wux.md'),
          'typo body',
        );
        return repoPath;
      };
      const render = (input: { cwd: string; slugRepo: string }) =>
        getOneRoleBootContent({
          slugRepo: input.slugRepo,
          slugRole: 'mechanic',
          subjects: null,
          cwd: input.cwd,
        });

      when('[t0] the mod pins ehmpathy/mechanic', () => {
        then('acme/mechanic boots as published', async () => {
          const cwd = genRepoSameSlug({
            slug: 'getOneRoleBootContent-c7t0-acme',
            of: 'ehmpathy/mechanic',
          });
          const { body } = await render({ cwd, slugRepo: 'acme' });
          expect(body).toContain('acme brief body');
        });

        then('.this/mechanic boots as published', async () => {
          const cwd = genRepoSameSlug({
            slug: 'getOneRoleBootContent-c7t0-this',
            of: 'ehmpathy/mechanic',
          });
          const { body } = await render({ cwd, slugRepo: '.this' });
          expect(body).toContain('.this brief body');
        });

        then(
          'ehmpathy/mechanic, the mod target, boots as published with the skip notice',
          async () => {
            const cwd = genRepoSameSlug({
              slug: 'getOneRoleBootContent-c7t0-ehmpathy',
              of: 'ehmpathy/mechanic',
            });
            const { body } = await render({ cwd, slugRepo: 'ehmpathy' });
            expect(body).toContain('<mod.skipped of="mechanic">');
            expect(body).toContain('no say or ref names it');
            expect(body).toContain('ehmpathy brief body');
            expect(body).not.toContain('typo body');
          },
        );
      });
    },
  );

  given('[case8] a role whose content holds a defect', () => {
    const render = (cwd: string) =>
      getOneRoleBootContent({
        slugRepo: '.this',
        slugRole: 'any',
        subjects: null,
        cwd,
      });

    when('[t0] a briefs dir holds an orphan .md.min', () => {
      then(
        'the render sets it aside as an orphan-min defect, never throws',
        async () => {
          const repoPath = genRoleDir({
            slug: 'getOneRoleBootContent-c8t0',
            bootYml: null,
          });
          writeFileSync(
            join(repoPath, '.agent/repo=.this/role=any/briefs/lost.md.min'),
            'lost body',
          );
          const { body, defects } = await render(repoPath);
          expect(body).toContain('core brief body');
          expect(body).not.toContain('lost body');
          expect(defects).toEqual([
            {
              kind: 'orphan-min',
              ref: { repo: '.this', role: 'any' },
              pathToFile: '.agent/repo=.this/role=any/briefs/lost.md.min',
              detail: null,
            },
          ]);
        },
      );
    });

    when('[t1] a said brief holds the cache boundary literal', () => {
      then(
        'the literal is defanged and named as a boundary-literal defect',
        async () => {
          const repoPath = genRoleDir({
            slug: 'getOneRoleBootContent-c8t1',
            bootYml: null,
          });
          writeFileSync(
            join(repoPath, '.agent/repo=.this/role=any/briefs/core.md'),
            `core brief body\n${BOOT_CACHE_BOUNDARY_LINE}\n`,
          );
          const { body, defects } = await render(repoPath);
          expect(body).not.toContain(BOOT_CACHE_BOUNDARY_LINE);
          expect(body).toContain(BOOT_CACHE_BOUNDARY_DEFANGED);
          expect(defects.map((one) => [one.kind, one.pathToFile])).toEqual([
            ['boundary-literal', '.agent/repo=.this/role=any/briefs/core.md'],
          ]);
        },
      );
    });

    when('[t2] the boot.yml will not parse', () => {
      then(
        'the role renders refs-only and names a spec-unparsed defect',
        async () => {
          const repoPath = genRoleDir({
            slug: 'getOneRoleBootContent-c8t2',
            bootYml: 'always:\n  briefs:\n    say: [briefs/core.md\n',
          });
          const { body, defects } = await render(repoPath);
          expect(body).toContain(
            '<brief.ref path=".agent/repo=.this/role=any/briefs/core.md"/>',
          );
          expect(body).not.toContain('core brief body');
          expect(defects).toHaveLength(1);
          expect(defects[0]).toMatchObject({
            kind: 'spec-unparsed',
            pathToFile: '.agent/repo=.this/role=any/boot.yml',
          });
          expect(defects[0]!.detail).toContain('boot.yml has invalid yaml');
        },
      );
    });

    when('[t3] the role is clean', () => {
      then('the render names no defect', async () => {
        const repoPath = genRoleDir({
          slug: 'getOneRoleBootContent-c8t3',
          bootYml: null,
        });
        const { defects } = await render(repoPath);
        expect(defects).toEqual([]);
      });
    });

    when(
      '[t4] an orphan .md.min sits under a dir the walk skips (dist)',
      () => {
        then(
          'the render walks as the payload and the stop memo walk: no defect, no content',
          async () => {
            const repoPath = genRoleDir({
              slug: 'getOneRoleBootContent-c8t4',
              bootYml: null,
            });
            mkdirSync(
              join(repoPath, '.agent/repo=.this/role=any/briefs/dist'),
              {
                recursive: true,
              },
            );
            writeFileSync(
              join(
                repoPath,
                '.agent/repo=.this/role=any/briefs/dist/built.md.min',
              ),
              'built body',
            );
            const { body, defects } = await render(repoPath);
            expect(body).not.toContain('built body');
            expect(defects).toEqual([]);
          },
        );
      },
    );
  });

  given('[case9] a focus on a subject that the role declares no more', () => {
    const renderAtGone = async (input: { slug: string; prepare: string }) => {
      const repoPath = genRoleDir({
        slug: input.slug,
        bootYml: 'subject.tiny:\n  briefs:\n    say:\n      - briefs/core.md\n',
      });
      writeFileSync(
        join(repoPath, 'package.json'),
        JSON.stringify({ scripts: { 'prepare:rhachet': input.prepare } }),
      );
      const error = await getError(
        getOneRoleBootContent({
          slugRepo: '.this',
          slugRole: 'any',
          subjects: ['gone'],
          cwd: repoPath,
        }),
      );
      expect(error).toBeInstanceOf(ConstraintError);
      return JSON.stringify(error);
    };

    when('[t0] the replay names a focus of that role', () => {
      then(
        'the fix is the one command that rewrites the line too',
        async () => {
          const said = await renderAtGone({
            slug: 'getOneRoleBootContent-c9t0',
            prepare: 'rhachet init --hooks --roles any::gone',
          });
          expect(said).toContain('rhx init --prep --roles +any::<one of tiny>');
        },
      );
    });

    when('[t1] the replay names the role whole, or another role', () => {
      then('the fix is a plain init, and says naught of the line', async () => {
        const said = await renderAtGone({
          slug: 'getOneRoleBootContent-c9t1',
          prepare: 'rhachet init --hooks --roles any other::gone',
        });
        expect(said).toContain('rhx init --roles +any::<one of tiny>');
        expect(said).not.toContain('--prep');
      });
    });
  });

  given('[case5] a role not linked on disk', () => {
    when('[t0] rendered', () => {
      then('a ConstraintError names the role and the re-link', async () => {
        const repoPath = genTempDir({ slug: 'getOneRoleBootContent-c5t0' });

        const error = await getError(
          getOneRoleBootContent({
            slugRepo: 'ehmpathy',
            slugRole: 'mechanic',
            subjects: null,
            cwd: repoPath,
          }),
        );

        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain('repo=ehmpathy role=mechanic');
        expect(JSON.stringify(error)).toContain(
          'rhx roles link --repo ehmpathy --role mechanic',
        );
      });
    });
  });
});
