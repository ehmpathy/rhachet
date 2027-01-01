import { ConstraintError } from 'helpful-errors';
import { getError, given, then, when } from 'test-fns';

import { genSampleRepoWithRoles } from '@src/.test/assets/genSampleRepoWithRoles';
import { genSampleRepoWithSubjects } from '@src/.test/assets/genSampleRepoWithSubjects';
import { ContextCli } from '@src/domain.objects/ContextCli';
import { getOneRepoActorOndiskDir } from '@src/domain.operations/actor/enrolled/getOneRepoActorOndiskDir';

import {
  existsSync,
  mkdirSync,
  readFileSync,
  readlinkSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { genCloneBoot } from './genCloneBoot';
import { BOOT_CACHE_BOUNDARY_LINE } from './getOneBootCacheBoundary';
import { getOneRhachetBootIntro } from './getOneRhachetBootIntro';
import { setBrainDirBoot } from './setBrainDirBoot';

const ROLES = [
  { repo: '.this', role: 'any', subjects: null },
  { repo: 'fixture', role: 'zeta', subjects: null },
];

/**
 * .what = a repo with two synthetic roles, `.this/any` and `fixture/zeta`
 */
const genRepoWithRoles = (input: { slug: string }): string =>
  genSampleRepoWithRoles({ slug: input.slug, roles: ROLES });

/**
 * .what = render one brain dir, with the context of the repo it renders, as each prod caller does
 */
const setBrainDirBootOfRepo = (input: Parameters<typeof setBrainDirBoot>[0]) =>
  setBrainDirBoot(
    input,
    new ContextCli({ cwd: input.repoPath, gitroot: input.repoPath }),
  );

describe('setBrainDirBoot', () => {
  given('[case1] a repo with two linked roles', () => {
    when('[t0] one brain dir is rendered', () => {
      then(
        'boot.md holds both roles, no stats block, and the pointer files are set',
        async () => {
          const repoPath = genRepoWithRoles({ slug: 'setBrainDirBoot-c1t0' });
          const brainDir = join(repoPath, 'brain', '.claude');

          const render = await setBrainDirBootOfRepo({
            brainDir,
            roles: ROLES,
            repoPath,
            scope: { kind: 'repo', actorExid: 'repo=ambient' },
          });

          const bootMd = readFileSync(render.bootMdPath, 'utf8');
          expect(render.bootMdPath).toEqual(join(brainDir, 'boot.md'));
          expect(bootMd).toContain('any brief body');
          expect(bootMd).toContain('zeta brief body');
          expect(bootMd).not.toContain('<stats>');
          expect(render.stats.roles).toEqual(2);
          expect(render.agentsMdReset).toEqual(false);
          expect(readFileSync(join(brainDir, 'AGENTS.md'), 'utf8')).toEqual(
            '@boot.md\n',
          );
          expect(readlinkSync(join(brainDir, 'CLAUDE.md'))).toEqual(
            'AGENTS.md',
          );
          expect(bootMd).toMatchSnapshot();
        },
      );

      then(
        'the agent a plain claude boots from is the same corpus, and its keys land beside it',
        async () => {
          const repoPath = genRepoWithRoles({ slug: 'setBrainDirBoot-c1t0c' });
          // the repo actor's brain dir: only it carries the agent
          const brainDir = join(
            getOneRepoActorOndiskDir({ repoPath }),
            'brain',
            '.claude',
          );

          const render = await setBrainDirBootOfRepo({
            brainDir,
            roles: ROLES,
            repoPath,
            scope: { kind: 'repo', actorExid: 'repo=ambient' },
          });

          const bootMd = readFileSync(render.bootMdPath, 'utf8');
          const agent = readFileSync(
            join(brainDir, 'agents', 'ambient.md'),
            'utf8',
          );
          expect(render.ambientAgent.kind).toEqual('CREATED');
          // the body after the frontmatter is the boot, byte for byte
          expect(agent.endsWith(`---\n${bootMd}`)).toEqual(true);
          expect(
            JSON.parse(
              readFileSync(join(brainDir, 'settings.of.repo.json'), 'utf8'),
            ),
          ).toEqual({
            agent: 'ambient',
            permissions: { deny: ['Agent(ambient)'] },
          });
        },
      );

      then('another actor gets no agent file and no key', async () => {
        const repoPath = genRepoWithRoles({ slug: 'setBrainDirBoot-c1t0e' });
        const brainDir = join(
          repoPath,
          '.agent',
          '.actors',
          'actor.via.hash=abc12345',
          'brain',
          '.claude',
        );

        const render = await setBrainDirBootOfRepo({
          brainDir,
          roles: ROLES,
          repoPath,
          scope: { kind: 'actor', actorExid: 'hash=abc12345' },
        });

        expect(render.ambientAgent.kind).toEqual('ABSENT');
        expect(existsSync(join(brainDir, 'agents', 'ambient.md'))).toEqual(
          false,
        );
        expect(existsSync(join(brainDir, 'settings.of.repo.json'))).toEqual(
          false,
        );
      });

      then(
        'a render with no roles writes no agent file and no key',
        async () => {
          const repoPath = genRepoWithRoles({ slug: 'setBrainDirBoot-c1t0d' });
          const brainDir = join(repoPath, 'brain', '.claude');

          const render = await setBrainDirBootOfRepo({
            brainDir,
            roles: [],
            repoPath,
            scope: { kind: 'repo', actorExid: 'repo=ambient' },
          });

          expect(render.ambientAgent.kind).toEqual('ABSENT');
          expect(existsSync(join(brainDir, 'agents', 'ambient.md'))).toEqual(
            false,
          );
          expect(existsSync(join(brainDir, 'settings.of.repo.json'))).toEqual(
            false,
          );
        },
      );

      then(
        'boot.md opens with the rhachet intro, ahead of every role',
        async () => {
          const repoPath = genRepoWithRoles({ slug: 'setBrainDirBoot-c1t0b' });
          const render = await setBrainDirBootOfRepo({
            brainDir: join(repoPath, 'brain', '.claude'),
            roles: ROLES,
            repoPath,
            scope: { kind: 'actor', actorExid: 'abc12345' },
          });

          // the intro tells a clone `rhx list` and `rhx <skill> --help` exist; a clone must
          //   read it first, in every actor's brain dir alike
          const bootMd = readFileSync(render.bootMdPath, 'utf8');
          const intro = getOneRhachetBootIntro().body;
          expect(bootMd.startsWith(intro)).toEqual(true);
          expect(bootMd.indexOf(intro)).toBeLessThan(
            bootMd.indexOf('any brief body'),
          );
          expect(bootMd.indexOf(intro)).toBeLessThan(
            bootMd.indexOf('zeta brief body'),
          );
        },
      );
    });

    when('[t1] two brain dirs are rendered, roles in opposite order', () => {
      then('the two boot.md files are byte-equal', async () => {
        const repoPath = genRepoWithRoles({ slug: 'setBrainDirBoot-c1t1' });

        const renderA = await setBrainDirBootOfRepo({
          brainDir: join(repoPath, 'a'),
          roles: ROLES,
          repoPath,
          scope: { kind: 'repo', actorExid: 'repo=ambient' },
        });
        const renderB = await setBrainDirBootOfRepo({
          brainDir: join(repoPath, 'b'),
          roles: [...ROLES].reverse(),
          repoPath,
          scope: { kind: 'actor', actorExid: 'abc12345' },
        });

        expect(readFileSync(renderB.bootMdPath, 'utf8')).toEqual(
          readFileSync(renderA.bootMdPath, 'utf8'),
        );
      });
    });

    when('[t2] one brain dir is rendered twice', () => {
      then('the second render yields the same bytes and no reset', async () => {
        const repoPath = genRepoWithRoles({ slug: 'setBrainDirBoot-c1t2' });
        const brainDir = join(repoPath, 'brain');
        const first = await setBrainDirBootOfRepo({
          brainDir,
          roles: ROLES,
          repoPath,
          scope: { kind: 'repo', actorExid: 'repo=ambient' },
        });
        const bytesFirst = readFileSync(first.bootMdPath, 'utf8');

        const second = await setBrainDirBootOfRepo({
          brainDir,
          roles: ROLES,
          repoPath,
          scope: { kind: 'repo', actorExid: 'repo=ambient' },
        });

        expect(readFileSync(second.bootMdPath, 'utf8')).toEqual(bytesFirst);
        expect(second.agentsMdReset).toEqual(false);
        expect(first.bootMdCreated).toEqual(true);
        expect(first.bootMdChanged).toEqual(true);
        expect(second.bootMdCreated).toEqual(false);
        expect(second.bootMdChanged).toEqual(false);
      });

      then(
        'a re-render with fewer roles reports the corpus changed',
        async () => {
          const repoPath = genRepoWithRoles({ slug: 'setBrainDirBoot-c1t2b' });
          const brainDir = join(repoPath, 'brain');
          await setBrainDirBootOfRepo({
            brainDir,
            roles: ROLES,
            repoPath,
            scope: { kind: 'repo', actorExid: 'repo=ambient' },
          });

          const narrowed = await setBrainDirBootOfRepo({
            brainDir,
            roles: ROLES.slice(0, 1),
            repoPath,
            scope: { kind: 'repo', actorExid: 'repo=ambient' },
          });

          expect(narrowed.bootMdCreated).toEqual(false);
          expect(narrowed.bootMdChanged).toEqual(true);
        },
      );

      then(
        'a boot.md whose bytes drifted is rewritten, and that is a change',
        async () => {
          // the report reads this flag: a byte-identical re-render must never say `upgraded`,
          //   but a hand-drifted boot.md is rewritten, and that IS news
          const repoPath = genRepoWithRoles({ slug: 'setBrainDirBoot-c1t2c' });
          const brainDir = join(repoPath, 'brain');
          const first = await setBrainDirBootOfRepo({
            brainDir,
            roles: ROLES,
            repoPath,
            scope: { kind: 'repo', actorExid: 'repo=ambient' },
          });

          writeFileSync(first.bootMdPath, 'stale corpus');
          const second = await setBrainDirBootOfRepo({
            brainDir,
            roles: ROLES,
            repoPath,
            scope: { kind: 'repo', actorExid: 'repo=ambient' },
          });
          expect(second.bootMdCreated).toEqual(false);
          expect(second.bootMdChanged).toEqual(true);
        },
      );
    });

    when('[t3] the same roles are rendered in two repos at two paths', () => {
      then('the two boot.md files are byte-equal', async () => {
        // two repos stand in for two worktrees: a repo path leaked into the corpus breaks this
        const repoPathA = genRepoWithRoles({ slug: 'setBrainDirBoot-c1t3a' });
        const repoPathB = genRepoWithRoles({ slug: 'setBrainDirBoot-c1t3b' });
        expect(repoPathA).not.toEqual(repoPathB);

        const renderA = await setBrainDirBootOfRepo({
          brainDir: join(repoPathA, 'brain'),
          roles: ROLES,
          repoPath: repoPathA,
          scope: { kind: 'repo', actorExid: 'repo=ambient' },
        });
        const renderB = await setBrainDirBootOfRepo({
          brainDir: join(repoPathB, 'brain'),
          roles: ROLES,
          repoPath: repoPathB,
          scope: { kind: 'repo', actorExid: 'repo=ambient' },
        });

        expect(readFileSync(renderB.bootMdPath, 'utf8')).toEqual(
          readFileSync(renderA.bootMdPath, 'utf8'),
        );
      });
    });
  });

  given(
    '[case5] published and repo=.this roles, rendered for the prompt cache',
    () => {
      when('[t0] one brain dir is rendered', () => {
        then(
          'every published role precedes every repo=.this role, parted by one boundary line',
          async () => {
            const repoPath = genRepoWithRoles({ slug: 'setBrainDirBoot-c5t0' });
            const render = await setBrainDirBootOfRepo({
              brainDir: join(repoPath, 'brain'),
              roles: ROLES,
              repoPath,
              scope: { kind: 'repo', actorExid: 'repo=ambient' },
            });
            const bootMd = readFileSync(render.bootMdPath, 'utf8');

            // the slug order alone would put `.this/any` first; the cache order puts it last
            const boundaryAt = bootMd.indexOf(
              `\n${BOOT_CACHE_BOUNDARY_LINE}\n`,
            );
            expect(boundaryAt).toBeGreaterThan(-1);
            expect(bootMd.indexOf('zeta brief body')).toBeLessThan(boundaryAt);
            expect(bootMd.indexOf('any brief body')).toBeGreaterThan(
              boundaryAt,
            );
            expect(bootMd.split(BOOT_CACHE_BOUNDARY_LINE)).toHaveLength(2);
          },
        );
      });

      when('[t1] a repo=.this brief is edited and the boot re-renders', () => {
        then('every byte before the boundary is byte-equal', async () => {
          // a local edit must void only the tail, so the published prefix stays a cache read
          const repoPath = genRepoWithRoles({ slug: 'setBrainDirBoot-c5t1' });
          const brainDir = join(repoPath, 'brain');
          const before = readFileSync(
            (
              await setBrainDirBootOfRepo({
                brainDir,
                roles: ROLES,
                repoPath,
                scope: { kind: 'repo', actorExid: 'repo=ambient' },
              })
            ).bootMdPath,
            'utf8',
          );

          writeFileSync(
            join(
              repoPath,
              '.agent',
              'repo=.this',
              'role=any',
              'briefs',
              'core.md',
            ),
            'any brief body, edited on a branch',
          );
          const after = readFileSync(
            (
              await setBrainDirBootOfRepo({
                brainDir,
                roles: ROLES,
                repoPath,
                scope: { kind: 'repo', actorExid: 'repo=ambient' },
              })
            ).bootMdPath,
            'utf8',
          );

          const prefixOf = (text: string) =>
            text.slice(0, text.indexOf(BOOT_CACHE_BOUNDARY_LINE));
          expect(after).not.toEqual(before);
          expect(prefixOf(after)).toEqual(prefixOf(before));
        });
      });

      when('[t2] only published roles are rendered', () => {
        then('no boundary line is written', async () => {
          const repoPath = genRepoWithRoles({ slug: 'setBrainDirBoot-c5t2' });
          const render = await setBrainDirBootOfRepo({
            brainDir: join(repoPath, 'brain'),
            roles: [{ repo: 'fixture', role: 'zeta', subjects: null }],
            repoPath,
            scope: { kind: 'repo', actorExid: 'repo=ambient' },
          });
          expect(readFileSync(render.bootMdPath, 'utf8')).not.toContain(
            BOOT_CACHE_BOUNDARY_LINE,
          );
        });
      });
    },
  );

  given('[case2] a role not linked on disk', () => {
    when('[t0] the brain dir is rendered', () => {
      then(
        'a ConstraintError names the role, and no boot.md is written',
        async () => {
          const repoPath = genRepoWithRoles({ slug: 'setBrainDirBoot-c2t0' });
          const brainDir = join(repoPath, 'brain');

          const error = await getError(
            setBrainDirBootOfRepo({
              brainDir,
              roles: [
                ...ROLES,
                { repo: 'fixture', role: 'absent', subjects: null },
              ],
              repoPath,
              scope: { kind: 'repo', actorExid: 'repo=ambient' },
            }),
          );

          expect(error).toBeInstanceOf(ConstraintError);
          expect(error.message).toContain('role=absent');
          const bootMdRead = await getError(async () =>
            readFileSync(join(brainDir, 'boot.md'), 'utf8'),
          );
          expect((bootMdRead as NodeJS.ErrnoException).code).toEqual('ENOENT');
        },
      );
    });
  });

  given('[case3] a brain dir with a hand-edited AGENTS.md', () => {
    when('[t0] the brain dir is rendered', () => {
      then('the render reports the reset', async () => {
        const repoPath = genRepoWithRoles({ slug: 'setBrainDirBoot-c3t0' });
        const brainDir = join(repoPath, 'brain');
        mkdirSync(brainDir, { recursive: true });
        writeFileSync(join(brainDir, 'AGENTS.md'), 'hand edit\n');

        const render = await setBrainDirBootOfRepo({
          brainDir,
          roles: ROLES,
          repoPath,
          scope: { kind: 'repo', actorExid: 'repo=ambient' },
        });

        expect(render.agentsMdReset).toEqual(true);
      });
    });
  });

  given('[case4] a brain dir with a CLAUDE.md file', () => {
    when('[t0] the brain dir is rendered', () => {
      then('a ConstraintError is thrown', async () => {
        const repoPath = genRepoWithRoles({ slug: 'setBrainDirBoot-c4t0' });
        const brainDir = join(repoPath, 'brain');
        mkdirSync(brainDir, { recursive: true });
        writeFileSync(join(brainDir, 'CLAUDE.md'), 'a human file');

        const error = await getError(
          setBrainDirBootOfRepo({
            brainDir,
            roles: ROLES,
            repoPath,
            scope: { kind: 'repo', actorExid: 'repo=ambient' },
          }),
        );

        expect(error).toBeInstanceOf(ConstraintError);
      });
    });
  });

  given('[case5] a role that declares subjects (wish 2, 3)', () => {
    // `always` holds base; `flow` inherits it; `lean` sheds it (genSampleRepoWithSubjects)
    when('[t0] the role is rendered at the focus any::flow', () => {
      then('boot.md holds always and flow, and no other subject', async () => {
        const repoPath = genSampleRepoWithSubjects({
          slug: 'setBrainDirBoot-c5t0',
        });
        const render = await setBrainDirBootOfRepo({
          brainDir: join(repoPath, 'brain', '.claude'),
          roles: [
            { repo: '.this', role: 'any', subjects: ['flow'] },
            { repo: 'fixture', role: 'zeta', subjects: null },
          ],
          repoPath,
          scope: { kind: 'repo', actorExid: 'repo=ambient' },
        });
        const bootMd = readFileSync(render.bootMdPath, 'utf8');
        expect(bootMd).toContain('any base body');
        expect(bootMd).toContain('any flow body');
        expect(bootMd).not.toContain('any lean body');
        expect(bootMd).toContain('zeta brief body');
      });

      then('the focused subject brings its own skills (SK1)', async () => {
        const repoPath = genSampleRepoWithSubjects({
          slug: 'setBrainDirBoot-c5t0-skill',
        });
        const render = await setBrainDirBootOfRepo({
          brainDir: join(repoPath, 'brain', '.claude'),
          roles: [{ repo: '.this', role: 'any', subjects: ['flow'] }],
          repoPath,
          scope: { kind: 'repo', actorExid: 'repo=ambient' },
        });
        expect(readFileSync(render.bootMdPath, 'utf8')).toContain(
          'skills/flow.sh',
        );
      });
    });

    when('[t1] the role is rendered at the focus any::lean', () => {
      then('boot.md holds lean alone, since lean sheds always', async () => {
        const repoPath = genSampleRepoWithSubjects({
          slug: 'setBrainDirBoot-c5t1',
        });
        const render = await setBrainDirBootOfRepo({
          brainDir: join(repoPath, 'brain', '.claude'),
          roles: [{ repo: '.this', role: 'any', subjects: ['lean'] }],
          repoPath,
          scope: { kind: 'repo', actorExid: 'repo=ambient' },
        });
        const bootMd = readFileSync(render.bootMdPath, 'utf8');
        expect(bootMd).toContain('any lean body');
        expect(bootMd).not.toContain('any base body');
        expect(bootMd).not.toContain('any flow body');
        expect(bootMd).not.toContain('skills/flow.sh');
      });
    });

    when('[t2] the role is rendered whole', () => {
      then('boot.md holds always and every subject, as before', async () => {
        const repoPath = genSampleRepoWithSubjects({
          slug: 'setBrainDirBoot-c5t2',
        });
        const render = await setBrainDirBootOfRepo({
          brainDir: join(repoPath, 'brain', '.claude'),
          roles: [{ repo: '.this', role: 'any', subjects: null }],
          repoPath,
          scope: { kind: 'repo', actorExid: 'repo=ambient' },
        });
        const bootMd = readFileSync(render.bootMdPath, 'utf8');
        expect(bootMd).toContain('any base body');
        expect(bootMd).toContain('any flow body');
        expect(bootMd).toContain('any lean body');
      });
    });

    when(
      '[t3] the recorded focus names a subject the spec no longer declares (U1)',
      () => {
        then(
          'the render halts loud and names the declared subjects',
          async () => {
            const repoPath = genSampleRepoWithSubjects({
              slug: 'setBrainDirBoot-c5t3',
            });
            const error = await getError(
              setBrainDirBootOfRepo({
                brainDir: join(repoPath, 'brain', '.claude'),
                roles: [{ repo: '.this', role: 'any', subjects: ['gone'] }],
                repoPath,
                scope: { kind: 'repo', actorExid: 'repo=ambient' },
              }),
            );
            expect(error).toBeInstanceOf(ConstraintError);
            expect(error.message).toContain("declares no subject 'gone'");
            expect(error.message).toContain('one of flow, lean');
            expect(error.message).toContain('rhx init --roles +any::');
          },
        );
      },
    );
  });

  given('[case6] an actor whose clone holds a clone boot', () => {
    when('[t0] a role changes and the brain dir re-renders', () => {
      then(
        'the clone drift carries the change, and the render reports it',
        async () => {
          // an actor dir laid out as `<actor>/brain/.claude`, rendered once
          const repoPath = genRepoWithRoles({ slug: 'setBrainDirBoot-c6t0' });
          const actorDir = join(
            repoPath,
            '.agent',
            '.actors',
            'actor.via.hash=abc12345',
          );
          const brainDir = join(actorDir, 'brain', '.claude');
          const renderFirst = await setBrainDirBootOfRepo({
            brainDir,
            roles: ROLES,
            repoPath,
            scope: { kind: 'actor', actorExid: 'abc12345' },
          });
          expect(renderFirst.drift).toEqual({
            actorDir,
            clones: [],
            rewritten: [],
            faults: [],
          });

          // a clone spawns on that boot, and holds it as its clone boot
          const spawned = genCloneBoot({ actorDir, serial: 'abc' })!;

          // the role brief changes; the brain dir re-renders
          const briefPath = join(
            repoPath,
            '.agent/repo=.this/role=any/briefs/core.md',
          );
          writeFileSync(briefPath, 'any brief body, now revised\n');
          const renderSecond = await setBrainDirBootOfRepo({
            brainDir,
            roles: ROLES,
            repoPath,
            scope: { kind: 'actor', actorExid: 'abc12345' },
          });
          expect(renderSecond.drift).toEqual({
            actorDir,
            clones: ['abc'],
            rewritten: ['abc'],
            faults: [],
          });
          expect(
            readFileSync(join(spawned.dir, 'CLAUDE.md'), 'utf8'),
          ).toContain('any brief body, now revised');
        },
      );
    });
  });

  given('[case7] a brain dir outside the actor layout', () => {
    when('[t0] it renders', () => {
      then('no actor holds it, so there is no drift fan-out', async () => {
        const repoPath = genRepoWithRoles({ slug: 'setBrainDirBoot-c7t0' });
        const render = await setBrainDirBootOfRepo({
          brainDir: join(repoPath, 'a'),
          roles: ROLES,
          repoPath,
          scope: { kind: 'repo', actorExid: 'repo=ambient' },
        });
        expect(render.drift).toBeNull();
      });
    });
  });
});
