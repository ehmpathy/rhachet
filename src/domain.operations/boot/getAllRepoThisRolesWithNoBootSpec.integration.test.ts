import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { genSampleFileTree } from '@src/.test/assets/genSampleFileTree';

import { chmodSync } from 'node:fs';
import { join } from 'node:path';
import { getAllRepoThisRolesWithNoBootSpec } from './getAllRepoThisRolesWithNoBootSpec';

describe('getAllRepoThisRolesWithNoBootSpec', () => {
  given(
    '[case1] roles with briefs, with skills, with both, and with neither',
    () => {
      const found = useBeforeAll(async () => {
        const repo = genTempDir({ slug: 'roles-with-no-boot-spec', git: true });
        const dir = genSampleFileTree({
          dir: join(repo, '.agent', 'repo=.this'),
          files: {
            'role=reader/briefs/tides.md': '# tides\n',
            'role=runner/skills/paddle.sh': '#!/usr/bin/env bash\n',
            'role=surfer/briefs/tides.md': '# tides\n',
            'role=surfer/skills/paddle.sh': '#!/usr/bin/env bash\n',
            'role=keyed/keyrack.yml': 'org: surfschool\n',
            'role=booted/boot.yml': "briefs: { ref: ['briefs/**/*.md'] }\n",
            'role=booted/briefs/tides.md': '# tides\n',
          },
        });
        chmodSync(join(dir, 'role=runner/skills/paddle.sh'), 0o755);
        chmodSync(join(dir, 'role=surfer/skills/paddle.sh'), 0o755);
        const messages = getAllRepoThisRolesWithNoBootSpec({ cwd: repo })
          .flatMap((skipped) => `${skipped.ref.role}\n${skipped.error.message}`)
          .sort();
        return { messages };
      });

      when('[t0] the roles with no boot.yml are asked for', () => {
        then('only a role that has a brief or a skill is named', () => {
          expect(found.messages).toHaveLength(3);
          expect(found.messages[0]).toMatch(/^reader\n/);
          expect(found.messages[1]).toMatch(/^runner\n/);
          expect(found.messages[2]).toMatch(/^surfer\n/);
        });

        then('the hint writes only the lines of what the role has', () => {
          const [reader, runner, surfer] = found.messages;
          expect(reader).toContain("briefs: { ref: ['briefs/**/*.md'] }");
          expect(reader).not.toContain('skills:');
          expect(runner).toContain("skills: { ref: ['skills/**/*.sh'] }");
          expect(runner).not.toContain('briefs:');
          expect(surfer).toContain('briefs:');
          expect(surfer).toContain('skills:');
        });

        then('the words match snapshot', () => {
          expect(found.messages.join('\n\n')).toMatchSnapshot();
        });
      });
    },
  );
});
