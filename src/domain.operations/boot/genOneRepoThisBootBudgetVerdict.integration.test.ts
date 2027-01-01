import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { genSampleFileTree } from '@src/.test/assets/genSampleFileTree';

import {
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { genOneRepoThisBootBudgetVerdict } from './genOneRepoThisBootBudgetVerdict';
import { BOOT_CACHE_BOUNDARY_LINE } from './getOneBootCacheBoundary';

/**
 * .what = a temp repo whose `.agent/repo=.this/role=any` boots one brief under the budget given
 */
const genRepoWithRoleAnyBoot = (input: {
  slug: string;
  budgetTokens: number;
}): { repo: string; pathToBrief: string } => {
  const repo = genTempDir({ slug: input.slug, git: true });
  const roleDir = genSampleFileTree({
    dir: join(repo, '.agent', 'repo=.this', 'role=any'),
    files: {
      'briefs/core.md':
        '# core\n\nthe one brief every clone of this repo reads at boot.\n',
      'boot.yml': [
        'budget:',
        `  tokens: ${input.budgetTokens}`,
        'always:',
        '  briefs:',
        '    say:',
        '      - briefs/core.md',
        '',
      ].join('\n'),
    },
  });
  return { repo, pathToBrief: join(roleDir, 'briefs', 'core.md') };
};

/**
 * .what = clamps the verdict the `.this` onStop hook asks on every stop
 * .why = an over-budget boot must hold EVERY stop until fixed, so only a clean verdict may
 *        be memoized; and a memo that survived an edit under `.this` would pass a boot that
 *        the edit pushed over its cap
 *
 * .note = INTEGRATION grain: it reads the filesystem and loads the tokenizer from disk
 */
describe('genOneRepoThisBootBudgetVerdict', () => {
  given('[case1] a .this boot far under its budget', () => {
    const scene = useBeforeAll(async () => {
      const { repo, pathToBrief } = genRepoWithRoleAnyBoot({
        slug: 'repo-this-verdict-within',
        budgetTokens: 50_000,
      });
      const first = await genOneRepoThisBootBudgetVerdict({ cwd: repo });
      const second = await genOneRepoThisBootBudgetVerdict({ cwd: repo });

      // an edit under `.this` must void the memo
      writeFileSync(
        pathToBrief,
        '# core\n\nthe one brief, now with one more line.\n\nand another.\n',
      );
      const third = await genOneRepoThisBootBudgetVerdict({ cwd: repo });
      return { first, second, third };
    });

    when('[t0] the verdict is first asked', () => {
      then('it reports naught over budget, from a fresh sweep', () => {
        expect(scene.first).toEqual({
          over: [],
          faults: [],
          defects: [],
          memo: 'miss',
        });
      });
    });

    when('[t1] the verdict is asked again with naught changed', () => {
      then('it returns the memoized clean verdict', () => {
        expect(scene.second).toEqual({
          over: [],
          faults: [],
          defects: [],
          memo: 'hit',
        });
      });
    });

    when('[t2] the verdict is asked after an edit to a brief', () => {
      then('the memo is voided and the sweep reruns', () => {
        expect(scene.third).toEqual({
          over: [],
          faults: [],
          defects: [],
          memo: 'miss',
        });
      });
    });
  });

  given('[case2] a .this boot over its budget', () => {
    const scene = useBeforeAll(async () => {
      const { repo } = genRepoWithRoleAnyBoot({
        slug: 'repo-this-verdict-over',
        budgetTokens: 10,
      });
      const first = await genOneRepoThisBootBudgetVerdict({ cwd: repo });
      const second = await genOneRepoThisBootBudgetVerdict({ cwd: repo });
      return { first, second };
    });

    when('[t0] the verdict is first asked', () => {
      then('it names the one spec over its budget', () => {
        expect(scene.first.memo).toEqual('miss');
        expect(scene.first.over).toHaveLength(1);
        expect(scene.first.over[0]?.pathToSpec).toContain(
          '.agent/repo=.this/role=any/boot.yml',
        );
        expect(scene.first.over[0]?.budget).toEqual(10);
        expect(scene.first.over[0]?.tokens).toBeGreaterThan(10);
      });
    });

    when('[t1] the verdict is asked again with naught changed', () => {
      then(
        '🔴 it sweeps again — an over-budget verdict is never memoized',
        () => {
          expect(scene.second.memo).toEqual('miss');
          expect(scene.second.over).toHaveLength(1);
        },
      );
    });
  });

  given('[case3] a .this role with content a boot sets aside', () => {
    const scene = useBeforeAll(async () => {
      const { repo, pathToBrief } = genRepoWithRoleAnyBoot({
        slug: 'repo-this-verdict-set-aside',
        budgetTokens: 50_000,
      });
      const pathToBoot = join(repo, '.agent/repo=.this/role=any/boot.yml');
      const bootSound = readFileSync(pathToBoot, 'utf8');

      writeFileSync(pathToBrief, `# core\n\n${BOOT_CACHE_BOUNDARY_LINE}\n`);
      const quoted = await genOneRepoThisBootBudgetVerdict({ cwd: repo });
      const again = await genOneRepoThisBootBudgetVerdict({ cwd: repo });

      writeFileSync(pathToBrief, '# core\n');
      writeFileSync(pathToBoot, 'always: [');
      const unread = await genOneRepoThisBootBudgetVerdict({ cwd: repo });

      writeFileSync(pathToBoot, bootSound);
      const pathToLost = join(dirname(pathToBrief), 'lost.md.min');
      writeFileSync(pathToLost, '# lost\n');
      const orphaned = await genOneRepoThisBootBudgetVerdict({ cwd: repo });
      const orphanedStill = await genOneRepoThisBootBudgetVerdict({
        cwd: repo,
      });

      rmSync(pathToLost);
      const cured = await genOneRepoThisBootBudgetVerdict({ cwd: repo });
      return { quoted, again, unread, orphaned, orphanedStill, cured };
    });

    when('[t0] its brief quotes the cache boundary', () => {
      then('it is a content defect, however often it is asked', () => {
        for (const { faults, defects, memo } of [scene.quoted, scene.again]) {
          expect(memo).toEqual('miss');
          expect(faults).toEqual([]);
          expect(defects).toHaveLength(1);
          expect(defects[0]?.kind).toEqual('boundary-literal');
          expect(defects[0]?.ref).toEqual({ repo: '.this', role: 'any' });
        }
      });
    });

    when('[t1] its boot.yml will not parse', () => {
      then('it is one content defect, told once, and no clean verdict', () => {
        expect(scene.unread.memo).toEqual('miss');
        expect(scene.unread.faults).toEqual([]);
        expect(scene.unread.defects).toHaveLength(1);
        expect(scene.unread.defects[0]?.kind).toEqual('spec-unparsed');
      });
    });

    when('[t2] it has an orphan .md.min', () => {
      then('the verdict names the orphan', () => {
        expect(scene.orphaned.over).toEqual([]);
        expect(scene.orphaned.defects).toHaveLength(1);
        expect(scene.orphaned.defects[0]?.kind).toEqual('orphan-min');
        expect(scene.orphaned.defects[0]?.pathToFile).toEqual(
          '.agent/repo=.this/role=any/briefs/lost.md.min',
        );
      });
      then('it sweeps again, since a defect is never memoized', () => {
        expect(scene.orphanedStill.memo).toEqual('miss');
        expect(scene.orphanedStill.defects).toHaveLength(1);
      });
    });

    when('[t3] each is mended', () => {
      then('there is none', () => {
        expect(scene.cured).toEqual({
          over: [],
          faults: [],
          defects: [],
          memo: 'miss',
        });
      });
    });
  });

  given('[case4] roles beside it with no boot.yml', () => {
    const scene = useBeforeAll(async () => {
      const { repo } = genRepoWithRoleAnyBoot({
        slug: 'repo-this-verdict-no-spec',
        budgetTokens: 50_000,
      });
      const dir = genSampleFileTree({
        dir: join(repo, '.agent', 'repo=.this'),
        files: {
          'role=surfer/briefs/tides.md': '# tides\n',
          'role=keys/keyrack.yml': 'org: surfschool\n',
          'role=bare/skills/.gitkeep': '',
        },
      });
      const found = await genOneRepoThisBootBudgetVerdict({ cwd: repo });
      writeFileSync(
        join(dir, 'role=surfer/boot.yml'),
        "briefs: { say: ['briefs/**/*.md'] }\n",
      );
      const cured = await genOneRepoThisBootBudgetVerdict({ cwd: repo });
      return { found, cured };
    });

    when('[t0] a stop asks', () => {
      then('the one with a brief is named, with the file to write', () => {
        expect(scene.found.faults).toHaveLength(1);
        const [fault] = scene.found.faults;
        expect(fault?.ref).toEqual({ repo: '.this', role: 'surfer' });
        expect(fault?.error.message).toContain('it has no boot.yml');
        expect(fault?.error.message).toContain('role=surfer/boot.yml');
      });
    });

    when('[t1] the file is written as the hint says', () => {
      then('there is no fault', () => {
        expect(scene.cured).toEqual({
          over: [],
          faults: [],
          defects: [],
          memo: 'miss',
        });
      });
    });
  });

  given(
    '[case5] a brief rewritten at the same size and mtime, past the budget',
    () => {
      const scene = useBeforeAll(async () => {
        const { repo, pathToBrief } = genRepoWithRoleAnyBoot({
          slug: 'repo-this-verdict-same-stat',
          budgetTokens: 300,
        });

        // a short brief, padded with spaces, sits under the cap (~181 tokens with its wrapper)
        const stampSec = 1_700_000_000;
        const contentShort = `# core\n\nok.\n${' '.repeat(400)}`;
        writeFileSync(pathToBrief, contentShort);
        utimesSync(pathToBrief, stampSec, stampSec);
        const statBefore = statSync(pathToBrief);
        const first = await genOneRepoThisBootBudgetVerdict({ cwd: repo });

        // a rewrite of equal byte length, stamped back to the prior mtime, as `cp -p` would
        const contentLong = Array.from(
          { length: contentShort.length / 2 },
          () => 'a ',
        ).join('');
        writeFileSync(pathToBrief, contentLong);
        utimesSync(pathToBrief, stampSec, stampSec);
        const statAfter = statSync(pathToBrief);
        const second = await genOneRepoThisBootBudgetVerdict({ cwd: repo });
        return { first, second, statBefore, statAfter };
      });

      when('[t0] the verdict is asked before the rewrite', () => {
        then('it reports naught over budget', () => {
          expect(scene.first).toEqual({
            over: [],
            faults: [],
            defects: [],
            memo: 'miss',
          });
        });
      });

      when('[t1] the verdict is asked after the rewrite', () => {
        then('the rewrite kept the size and mtime of the prior brief', () => {
          expect(scene.statAfter.size).toEqual(scene.statBefore.size);
          expect(scene.statAfter.mtimeMs).toEqual(scene.statBefore.mtimeMs);
        });

        then(
          '🔴 the memo is voided by content, and the overage is named',
          () => {
            expect(scene.second.memo).toEqual('miss');
            expect(scene.second.over).toHaveLength(1);
          },
        );
      });
    },
  );
});
