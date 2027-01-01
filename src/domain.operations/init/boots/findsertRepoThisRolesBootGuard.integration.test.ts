import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { genSampleFileTree } from '@src/.test/assets/genSampleFileTree';
import { getAllRepoBootSpecCosts } from '@src/domain.operations/boot/getAllRepoBootSpecCosts';

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { findsertRepoThisRolesBootGuard } from './findsertRepoThisRolesBootGuard';

/**
 * .what = a temp repo whose `.agent/repo=.this` has the files given, by role
 */
const genRepoWithRoles = (input: {
  slug: string;
  files: Record<string, string>;
}): { repo: string; readBoot: (role: string) => string } => {
  const repo = genTempDir({ slug: input.slug });
  const dir = genSampleFileTree({
    dir: join(repo, '.agent', 'repo=.this'),
    files: input.files,
  });
  return {
    repo,
    readBoot: (role) =>
      readFileSync(join(dir, `role=${role}/boot.yml`), 'utf8'),
  };
};

const BOOT_YML_NO_BUDGET = [
  '# the repo briefs every clone reads',
  'always:',
  '  briefs:',
  '    say:',
  '      - briefs/core.md',
  '',
].join('\n');

const asBootYmlWith = (input: { budget: string }): string =>
  BOOT_YML_NO_BUDGET.replace(
    'always:',
    `budget:\n  tokens: ${input.budget}\nalways:`,
  );

/**
 * .what = clamps the findsert of the budget each boot of a repo's own roles owes
 * .why = the budget is created where absent and NEVER changed where present — an author's
 *        declared cap of any size is theirs to keep. it is also the opt-in that arms the
 *        built-in onStop gate, so no hook file is written here
 *
 * .note = INTEGRATION grain: it reads and writes the filesystem
 */
describe('findsertRepoThisRolesBootGuard', () => {
  given('[case1] a repo with no .agent/repo=.this dir', () => {
    const scene = useBeforeAll(async () => {
      const repo = genTempDir({ slug: 'repo-this-guard-absent' });
      const created = await findsertRepoThisRolesBootGuard({ repoPath: repo });
      return { repo, created };
    });

    when('[t0] the guard is findserted', () => {
      then('it creates none and writes naught', () => {
        expect(scene.created).toEqual([]);
        expect(existsSync(join(scene.repo, '.agent'))).toEqual(false);
      });
    });
  });

  given('[case2] two roles with a payload and no budget', () => {
    const scene = useBeforeAll(async () => {
      const { repo, readBoot } = genRepoWithRoles({
        slug: 'repo-this-guard-no-budget',
        files: {
          'role=any/boot.yml': BOOT_YML_NO_BUDGET,
          'role=any/briefs/core.md': '# core\n',
          'role=tuner/boot.yml': BOOT_YML_NO_BUDGET,
          'role=tuner/briefs/core.md': '# core\n',
        },
      });
      const first = await findsertRepoThisRolesBootGuard({ repoPath: repo });
      const bootsAfterFirst = [readBoot('any'), readBoot('tuner')];
      const second = await findsertRepoThisRolesBootGuard({ repoPath: repo });
      const bootsAfterSecond = [readBoot('any'), readBoot('tuner')];
      return { repo, first, second, bootsAfterFirst, bootsAfterSecond };
    });

    when('[t0] the guard is findserted', () => {
      then('each role gets the default budget', () => {
        expect(scene.first).toEqual([
          { role: 'any', tokens: 5_000 },
          { role: 'tuner', tokens: 5_000 },
        ]);
      });

      then('the budget lands under the lead comment, above the payload', () => {
        const wanted = [
          '# the repo briefs every clone reads',
          'budget:',
          '  tokens: 5_000',
          'always:',
          '  briefs:',
          '    say:',
          '      - briefs/core.md',
          '',
        ].join('\n');
        expect(scene.bootsAfterFirst).toEqual([wanted, wanted]);
      });

      then('no hook file is written, since the gate is built in', () => {
        expect(
          existsSync(join(scene.repo, '.agent/repo=.this/role=any/hooks.yml')),
        ).toEqual(false);
      });
    });

    when('[t1] the guard is findserted again', () => {
      then('it creates none and changes naught', () => {
        expect(scene.second).toEqual([]);
        expect(scene.bootsAfterSecond).toEqual(scene.bootsAfterFirst);
      });
    });
  });

  given('[case3] a boot.yml that already declares its own budget', () => {
    const scene = useBeforeAll(async () => {
      const { repo, readBoot } = genRepoWithRoles({
        slug: 'repo-this-guard-own-budget',
        files: { 'role=any/boot.yml': asBootYmlWith({ budget: '25_000' }) },
      });
      const created = await findsertRepoThisRolesBootGuard({ repoPath: repo });
      return { created, bootAfter: readBoot('any') };
    });

    when('[t0] the guard is findserted', () => {
      then('the declared budget is kept byte for byte', () => {
        expect(scene.created).toEqual([]);
        expect(scene.bootAfter).toEqual(asBootYmlWith({ budget: '25_000' }));
      });
    });
  });

  given('[case4] a boot.yml with no payload key, and a role with none', () => {
    const scene = useBeforeAll(async () => {
      const { repo, readBoot } = genRepoWithRoles({
        slug: 'repo-this-guard-no-payload',
        files: {
          'role=any/boot.yml': '# a spec with no payload yet\n',
          'role=tuner/readme.md': '# tuner\n',
        },
      });
      const created = await findsertRepoThisRolesBootGuard({ repoPath: repo });
      return { repo, created, bootAfter: readBoot('any') };
    });

    when('[t0] the guard is findserted', () => {
      then('no budget is added, since there is no payload to cap', () => {
        expect(scene.created).toEqual([]);
        expect(scene.bootAfter).toEqual('# a spec with no payload yet\n');
      });

      then('no boot.yml is created for the author', () => {
        expect(
          existsSync(join(scene.repo, '.agent/repo=.this/role=tuner/boot.yml')),
        ).toEqual(false);
      });
    });
  });

  given('[case5] a boot that already weighs more than the default', () => {
    const scene = useBeforeAll(async () => {
      const { repo, readBoot } = genRepoWithRoles({
        slug: 'repo-this-guard-heavy',
        files: {
          'role=any/boot.yml': BOOT_YML_NO_BUDGET,
          'role=any/briefs/core.md': 'the surfer waits for a wave. '.repeat(
            1_200,
          ),
        },
      });
      const { costs } = await getAllRepoBootSpecCosts({
        cwd: repo,
        globs: ['.agent/repo=.this/role=any/boot.yml'],
        subjects: false,
      });
      const created = await findsertRepoThisRolesBootGuard({ repoPath: repo });
      return {
        created,
        weight: costs[0]?.tokens ?? 0,
        bootAfter: readBoot('any'),
      };
    });

    when('[t0] the guard is findserted', () => {
      then('its budget is its weight, up to the next thousand', () => {
        const tokens = scene.created[0]?.tokens ?? 0;
        expect(scene.weight).toBeGreaterThan(5_000);
        expect(tokens % 1_000).toEqual(0);
        expect(tokens - scene.weight).toBeGreaterThanOrEqual(0);
        expect(tokens - scene.weight).toBeLessThan(1_000);
        expect(scene.bootAfter).toEqual(
          asBootYmlWith({ budget: `${tokens / 1_000}_000` }),
        );
      });
    });
  });

  given('[case6] one boot.yml that will not parse, beside a sound one', () => {
    const scene = useBeforeAll(async () => {
      const { repo, readBoot } = genRepoWithRoles({
        slug: 'repo-this-guard-broken',
        files: {
          'role=any/boot.yml': 'always: [\n',
          'role=tuner/boot.yml': BOOT_YML_NO_BUDGET,
          'role=tuner/briefs/core.md': '# core\n',
        },
      });
      const created = await findsertRepoThisRolesBootGuard({ repoPath: repo });
      return { created, bootAfter: readBoot('any') };
    });

    when('[t0] the guard is findserted', () => {
      then('the broken one is left alone, the sound one gets its own', () => {
        expect(scene.created).toEqual([{ role: 'tuner', tokens: 5_000 }]);
        expect(scene.bootAfter).toEqual('always: [\n');
      });
    });
  });

  given('[case7] a boot.yml that parses as yaml but mixes two modes', () => {
    const content =
      'briefs:\n  say:\n    - briefs/a.md\nalways:\n  briefs:\n    say:\n      - briefs/a.md\n';
    const scene = useBeforeAll(async () => {
      const { repo, readBoot } = genRepoWithRoles({
        slug: 'repo-this-guard-mixed-mode',
        files: { 'role=any/boot.yml': content },
      });
      const created = await findsertRepoThisRolesBootGuard({ repoPath: repo });
      return { created, bootAfter: readBoot('any') };
    });

    when('[t0] the guard is findserted', () => {
      then('it leaves the spec for its author, and never halts', () => {
        expect(scene.created).toEqual([]);
        expect(scene.bootAfter).toEqual(content);
      });
    });
  });
});
