import { ConstraintError } from 'helpful-errors';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { genSampleFileTree } from '@src/.test/assets/genSampleFileTree';

import { chmodSync } from 'node:fs';
import { join } from 'node:path';
import { getAllRepoThisBootFaults } from './getAllRepoThisBootFaults';

describe('getAllRepoThisBootFaults', () => {
  given('[case1] two roles, one with a brief that can’t be read', () => {
    const faults = useBeforeAll(async () => {
      const repo = genTempDir({ slug: 'repo-this-boot-faults', git: true });
      const spec = "briefs: { say: ['briefs/**/*.md'] }\n";
      const dir = genSampleFileTree({
        dir: join(repo, '.agent', 'repo=.this'),
        files: {
          'role=surfer/boot.yml': spec,
          'role=surfer/briefs/tides.md': '# tides\n',
          'role=shaper/boot.yml': spec,
          'role=shaper/briefs/foam.md': '# foam\n',
        },
      });
      // a root process reads through any mode, so this case cannot observe EACCES as root
      if (process.getuid?.() === 0)
        throw new ConstraintError('this case needs a non-root user', {
          hint: 'run the suite as a non-root user, as ci does',
        });
      chmodSync(join(dir, 'role=shaper/briefs/foam.md'), 0o000);
      return { all: await getAllRepoThisBootFaults({ cwd: repo }) };
    });

    when('[t0] the boots are asked for what they leave out', () => {
      then('that one role is named, with what its render threw', () => {
        expect(faults.all).toHaveLength(1);
        expect(faults.all[0]?.ref).toEqual({ repo: '.this', role: 'shaper' });
        expect(faults.all[0]?.error.message).toContain('EACCES');
      });
    });
  });
});
